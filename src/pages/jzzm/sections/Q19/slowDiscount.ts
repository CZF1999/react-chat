/** 故意拖慢一点，方便感受「算不算」的差别 */
export function slowDiscount(price: number) {
  let acc = 0;
  console.log("我被触发了");
  for (let i = 0; i < 900_000_000; i++) acc += i % 3;
  return Math.round(price * 0.8 + (acc % 1));
}
