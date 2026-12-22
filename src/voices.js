// Glottal pulses mixed with breath, then shaped by three moving vowel resonances.
// Generate short reusable mono samples, independent of the gameplay random stream.
export function vocal(ctx, sharp, kind, take) {
  const hurt = kind === 'hurt', scream = kind === 'ko';
  const seconds = (scream ? .94 : hurt ? .24 : .31) * (1+take*.065);
  const rate = 24000;
  const buffer = ctx.createBuffer(1,Math.floor(rate*seconds),rate);
  const data = buffer.getChannelData(0);
  const vowels = [[780,1160,2590],[540,940,2340],[680,1660,2750],[450,820,2460]];
  const start = vowels[take], end = vowels[scream ? 0 : hurt ? 3 : 1];
  const filters = [0,1,2].map((_,i)=>({
    z1:0,z2:0, r:Math.exp(-Math.PI*[95,155,240][i]/rate)
  }));
  let phase=0, seed=149+take, peak=.001;
  for (let i=0; i<data.length; i++) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    const noise = seed/2147483648-1;
    const t=i/rate, u=t/seconds;
    const base = (sharp ? 237 : 124) * (scream ? 1.41 : hurt ? .93 : 1.15);
    const contour = .94+.36*Math.sin(Math.PI*Math.min(1,u*1.64))-.36*u;
    phase += base*(contour+.046*noise+.04*Math.sin(t*91))/rate;
    const p=phase%1;
    const glottis = (p<.42 ? Math.sin(p*15) : 0) * (sharp ? .88 : .79+.27*Math.sin(phase*Math.PI));
    const breath = (sharp ? .23 : .14)+.67*Math.exp(-t*38)+.42*u*u;
    const source = glottis*Math.min(1,22*t) + breath*noise;
    let sample=0;
    for (let j=0;j<3;j++) {
      const f=filters[j];
      const hz=(start[j]+(end[j]-start[j])*u)*(sharp?1.18:.91);
      const y=source*(1-f.r)+2*f.r*Math.cos(2*Math.PI*hz/rate)*f.z1-f.r*f.r*f.z2;
      f.z2=f.z1; f.z1=y;
      sample+=y*[1,.87,.55][j];
    }
    data[i]=Math.tanh(sample*3)*Math.min(1,t*115)*Math.pow(1-u,scream ? .55 : 1.13);
    peak=Math.max(peak,Math.abs(data[i]));
  }
  for(let i=0;i<data.length;i++) data[i]/=peak;
  return buffer;
}
