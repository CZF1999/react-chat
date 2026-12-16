import { configureStore } from '@reduxjs/toolkit'
import userReducer from './modules/userSlice'
import configReducer from './modules/configSlice'

/** @interview Q32 | RTK store：用户/配置；聊天在 useChatStore（Zustand）· react-interview-prep.md */
/** @interview Q47 | 收敛原则：服务端态/客户端 UI/页面态划分，新模块避免双写 · react-interview-prep.md */
export const store = configureStore({
    reducer: {
        user: userReducer,
        config: configReducer
    }
})
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch