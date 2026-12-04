import mysql from 'mysql2/promise';

const MYSQL_CONFIG = {
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: process.env.MYSQL_PASSWORD || 'chenzhifei',
};

let pool: mysql.Pool;

/**
 * 初始化数据库和表
 * 在服务器启动时调用
 */
export async function initDB(): Promise<void> {
  const initConn = await mysql.createConnection(MYSQL_CONFIG);

  try {
    await initConn.query(
      `CREATE DATABASE IF NOT EXISTS \`cms_chat\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    console.log('[db] 数据库 cms_chat 已就绪');
  } finally {
    await initConn.end();
  }

  pool = mysql.createPool({
    ...MYSQL_CONFIG,
    database: 'cms_chat',
    waitForConnections: true,
    connectionLimit: 10,
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS \`sessions\` (
      \`id\` VARCHAR(64) NOT NULL,
      \`title\` VARCHAR(255) NOT NULL DEFAULT '新对话',
      \`created_at\` BIGINT NOT NULL,
      \`updated_at\` BIGINT NOT NULL,
      \`is_paused\` TINYINT NOT NULL DEFAULT 0,
      \`paused_message\` TEXT DEFAULT NULL,
      \`resume_event_count\` INT DEFAULT NULL,
      \`active_leaf_id\` INT DEFAULT NULL,
      \`user_id\` VARCHAR(128) DEFAULT NULL,
      \`next_message_seq\` INT NOT NULL DEFAULT 1,
      PRIMARY KEY (\`id\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  for (const col of [
    { name: 'is_paused', def: 'TINYINT NOT NULL DEFAULT 0' },
    { name: 'paused_message', def: 'TEXT DEFAULT NULL' },
    { name: 'resume_event_count', def: 'INT DEFAULT NULL' },
    { name: 'active_leaf_id', def: 'INT DEFAULT NULL' },
    { name: 'user_id', def: 'VARCHAR(128) DEFAULT NULL' },
    { name: 'next_message_seq', def: 'INT NOT NULL DEFAULT 1' },
  ]) {
    try {
      await pool.query(
        `ALTER TABLE \`sessions\` ADD COLUMN \`${col.name}\` ${col.def}`,
      );
    } catch {
      /* 列已存在 */
    }
  }

  try {
    await pool.query(
      'ALTER TABLE `sessions` MODIFY COLUMN `active_leaf_id` INT DEFAULT NULL',
    );
  } catch {
    /* 类型已是 INT 或有脏数据，migrate 会处理 */
  }

  await migrateMessagesToSessionSeq();

  console.log('[db] 表 sessions / messages 已就绪（会话内 INT message id）');
}

/**
 * 消息 id 改为会话内递增 INT，主键 (session_id, id)。
 * 与旧 VARCHAR 全局主键不兼容：开发库直接重建 messages 并重置序号。
 */
async function migrateMessagesToSessionSeq(): Promise<void> {
  if (!pool) return;

  const [cols] = await pool.query(
    `SELECT DATA_TYPE AS dataType
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'messages'
       AND COLUMN_NAME = 'id'`,
  );
  const dataType = String((cols as any[])[0]?.dataType || '').toLowerCase();
  const needsRebuild =
    !(cols as any[]).length ||
    dataType === 'varchar' ||
    dataType === 'char' ||
    dataType === 'text';

  if (!needsRebuild) {
    try {
      await pool.query(
        'ALTER TABLE `messages` DROP PRIMARY KEY, ADD PRIMARY KEY (`session_id`, `id`)',
      );
    } catch {
      /* 已是复合主键 */
    }
    return;
  }

  console.warn(
    '[db] 检测到旧版 messages.id（非会话内 INT），重建 messages 表并清空旧消息',
  );

  await pool.query('SET FOREIGN_KEY_CHECKS = 0');
  await pool.query('DROP TABLE IF EXISTS `messages`');
  await pool.query('SET FOREIGN_KEY_CHECKS = 1');

  await pool.query(`
    CREATE TABLE \`messages\` (
      \`id\` INT NOT NULL,
      \`session_id\` VARCHAR(64) NOT NULL,
      \`role\` ENUM('user', 'assistant') NOT NULL,
      \`content\` TEXT NOT NULL,
      \`content_blocks\` JSON DEFAULT NULL,
      \`thinking_stages\` JSON DEFAULT NULL,
      \`created_at\` BIGINT NOT NULL,
      \`parent_id\` INT DEFAULT NULL,
      \`sibling_group_id\` INT DEFAULT NULL,
      \`version_index\` INT NOT NULL DEFAULT 0,
      PRIMARY KEY (\`session_id\`, \`id\`),
      INDEX \`idx_session_sibling\` (\`session_id\`, \`sibling_group_id\`, \`version_index\`),
      CONSTRAINT \`fk_messages_session\`
        FOREIGN KEY (\`session_id\`)
        REFERENCES \`sessions\` (\`id\`)
        ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(
    `UPDATE sessions
     SET active_leaf_id = NULL,
         next_message_seq = 1,
         is_paused = 0,
         paused_message = NULL,
         resume_event_count = NULL`,
  );
}

export default {
  get pool() {
    return pool;
  },
};
