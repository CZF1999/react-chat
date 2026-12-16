import { useState, useRef, useCallback } from 'react';
import type { TablePaginationConfig } from 'antd/es/table';

interface UseTablePageOptions<T, S> {
    fetchApi: (params: S) => Promise<{
        list: T[];
        total?: number;
    }>;
    defaultPageSize?: number;
}

/** @interview Q12 | 泛型 useTablePage<T,S>：列表类型 + 搜索参数类型 · react-interview-prep.md */
/** @interview Q14 | loading/dataSource 多次 set；React 18 事件里自动批处理 · react-interview-prep.md */
/** @interview Q18 | searchParamsRef：不触发渲染的可变缓存 · react-interview-prep.md */
/** @interview Q22 | 闭包陷阱：翻页读 ref 最新搜索条件，避免脏读 · react-interview-prep.md */
/** @interview Q29 | 列表套路：搜索/分页/loading；翻页保留条件 · react-interview-prep.md */
/** @interview Q30 | 统一 loading/dataSource/pagination；request 不依赖未更新 state · react-interview-prep.md */
/** @interview Q50 | AI 协作可讲：补 hook 单测、小步对照现有 pattern · react-interview-prep.md */
export const useTablePage = <T, S>({
    fetchApi,
    defaultPageSize = 50,
}: UseTablePageOptions<T, S>) => {
    const [loading, setLoading] = useState(false);
    const [dataSource, setDataSource] = useState<T[]>([]);
    const [pagination, setPagination] = useState<TablePaginationConfig>({
        current: 1,
        pageSize: defaultPageSize,
        total: 0,
    });
    // 👇 使用 ref 缓存搜索条件，避免翻页时丢失，同时避免闭包陷阱
    const searchParamsRef = useRef<S>({} as S);

    // 👇 核心请求方法：直接接收分页参数，不依赖异步的 state
    const request = useCallback(async (pageNum: number, pageSize: number, params: S) => {
        setLoading(true);
        let aborted = false;
        try {
            const res = await fetchApi({
                ...params,
                pageNum,
                pageSize,
            });
            setDataSource(res.list);
            setPagination(prev => ({
                ...prev,
                current: pageNum,
                pageSize,
                total: res.total || 0
            }));
        } catch (error) {
            // 被新请求/卸载 abort 时不覆盖 loading，避免竞态闪断
            if (error instanceof DOMException && error.name === "AbortError") {
                aborted = true;
            } else {
                console.error('获取数据失败:', error);
            }
        } finally {
            if (!aborted) {
                setLoading(false);
            }
        }
    }, [fetchApi]);
    // 搜索/初始化时调用（默认重置到第一页）
    const fetchData = useCallback((params?: S) => {
        if (params) {
            searchParamsRef.current = params;
        }
        request(1, pagination.pageSize!, searchParamsRef.current);
    }, [request, pagination.pageSize]);
    // 👇 修复：fallback 使用当前 state 中已选中的 pagination.current 和 pagination.pageSize
    const handleTableChange = useCallback((newPagination: TablePaginationConfig) => {
        const {
            current = pagination.current,
            pageSize = pagination.pageSize
        } = newPagination;
        request(current!, pageSize!, searchParamsRef.current);
    }, [request, pagination.current, pagination.pageSize]);

    const resetPagination = useCallback(() => {
        setPagination(prev => ({ ...prev, current: 1 }));
    }, []);

    return {
        loading,
        dataSource,
        pagination,
        fetchData,
        handleTableChange,
        resetPagination,
    };
};