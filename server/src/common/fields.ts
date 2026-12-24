/** 클래스에서 메서드를 뺀 값들. entity 생성자가 받는 타입으로 쓴다. */
export type Fields<T> = {
    [K in keyof T as T[K] extends (...args: never[]) => unknown ? never : K]: T[K]
}
