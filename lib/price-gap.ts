export function priceGap(price:number|null,entry:number|null){
  if(!(Number(price)>0 && Number(entry)>0))return "가격 비교 대기";
  const delta=(Number(price)/Number(entry)-1)*100;
  return delta===0?"매수기준과 같음":"매수기준보다 "+Math.abs(delta).toFixed(1)+"% "+(delta>0?"높음":"낮음");
}