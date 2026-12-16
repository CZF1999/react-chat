import {useState, useEffect} from 'react';

/** @interview Q12 | 泛型 hook 类型：useDebounce<T> · react-interview-prep.md */
/** @interview Q16 | 依赖 [value, delay]；漏依赖会闭包旧值 · react-interview-prep.md */
/** @interview Q17 | cleanup clearTimeout，防泄漏 · react-interview-prep.md */
/** @interview Q21 | 自定义 Hook：封装有状态行为 + 可清理副作用 · react-interview-prep.md */
/** @interview Q23 | 手写防抖：state + setTimeout + cleanup · react-interview-prep.md */
export const useDebounce = <T, >(value: T, delay: number) => { 
    const [debouncedValue, setDebouncedValue] = useState(value);
    useEffect(() => { 
        const timer = setTimeout(() => { 
            setDebouncedValue(value);
        }, delay);
        return () => { 
            clearTimeout(timer);
        }
    }, [value, delay]);
    return debouncedValue;
}