// Engines made one ignition at a time (idea: Afterglow by lkuczborski, MIT; this is our own code). Every charge burns a little differently, a closed throttle
// sounds different from an open one, and the answer of the exhaust is measured from real recordings (measurements of recordings -> PIPES).
export const CORE = function (sr) {
  // cylinders, their strengths, rise and decay of the pulse (ms), unevenness, valve tick, diesel knock, pops when you lift, intake
  const T = {
    bike: [[1], 0.35, 4.6, 0.1, 0.22, 0, 0.0015, 0.5],
    scooter: [[1], 0.4, 4, 0.08, 0.16, 0, 0, 0.35],
    duke: [[1], 0.3, 3.6, 0.1, 0.2, 0, 0.007, 0.7],
    car: [[1, 0.87, 1.06, 0.93], 0.4, 2.9, 0.05, 0.05, 0, 0, 0.4],
    diesel: [[1, 0.9, 1.05, 0.94], 0.45, 3.4, 0.07, 0.06, 0.55, 0, 0.35],
    big: [[1, 0.82, 1.04, 0.9, 0.97, 0.85], 0.6, 5, 0.08, 0.05, 0.7, 0, 0.4],
  };
  let q = T.car,
    ph = 0,
    cyl = 0,
    P = [],
    n0 = 0,
    n1 = 0,
    kf = 0,
    ky = 0,
    kz = 0,
    tick = 0,
    pop = 0,
    wob = 0,
    seed = 7,
    sh = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1,
    gs = () => (rnd() + rnd() + rnd()) * 0.58;
  return {
    set(t) {
      q = T[t] || T.car;
    },
    run(out, rpm, load) {
      const [B, rise, decay, un, vt, dk, pp, intake] = q,
        N = B.length,
        idle = Math.max(0, 1 - rpm / 1700),
        off = 1 - load,
        kr = Math.exp(-1000 / (rise * sr)),
        kd = Math.exp(-1000 / (decay * (1 + 0.5 * off) * sr)),
        w0 = (2 * Math.PI * (dk ? 1900 : 3100)) / sr,
        kr2 = Math.exp(-1 / (0.0016 * sr)),
        c1 = 2 * Math.cos(w0) * kr2,
        c2 = -kr2 * kr2;
      for (let i = 0; i < out.length; i++) {
        wob += (gs() * 0.004 - wob) * 0.0006;
        ph += (rpm / 120 / sr) * (1 + wob * (1 + 6 * idle));
        const at = (cyl + 1) / N;
        if (ph >= at - 1e-9) {
          cyl++;
          if (cyl >= N) {
            cyl = 0;
            ph -= 1;
          }
          let a = B[cyl] * (0.34 + 0.66 * load) * (1 + gs() * (un + 0.16 * off + 0.1 * idle));
          if (idle > 0.2 && rnd() > 0.94) a *= 0.45;
          /* a weak one now and then at idle */ P.push([a, 1, 1]);
          if (P.length > 6) P.shift();
          if (dk) {
            kf = dk * (0.55 + 0.45 * off + 0.5 * idle) * (1 + 0.4 * rnd());
            ky += kf * 0.5;
          }
          tick = vt * (0.6 + 0.4 * rnd());
          if (pp && off > 0.8 && rpm > 3200 && rnd() > 1 - pp * 14) pop = 1.4 + rnd() * 0.5;
        }
        let y = 0;
        for (const p of P) {
          p[1] *= kr;
          p[2] *= kd;
          y += p[0] * (1 - p[1]) * p[2];
        }
        const w = rnd();
        n0 += (w - n0) * 0.22;
        n1 += (n0 - n1) * 0.1;
        const gas = Math.min(1, y); // rush of gas in the pulse, breath of the intake between
        y = y * (1 + 0.22 * n0) + n1 * (0.12 + intake * load * (0.25 + rpm / 9000)) * (0.35 + 0.65 * (1 - gas));
        const z = c1 * ky + c2 * kz + tick * w * 0.25;
        kz = ky;
        ky = z;
        tick *= 0.986;
        y += z * 0.32;
        if (pop > 0.01) {
          y += (n0 * 1.1 + w * 0.1) * pop;
          pop *= 1 - 210 / sr;
        }
        sh += (y - sh) * 0.0009;
        out[i] = Math.tanh((y - sh) * (0.9 + 0.5 * load)) * 0.62; // no constant pressure at the ear
      }
    },
  };
};
export const PIPES = {
  bike: [
    "b31xqZ7K1yfkEx3vUPB7/5QEI//c/XP9yP2g/W7+TP9tALsAyQCaAHQAWAD6/wEA0/8lACgAPwBBAFsAaABfAEkAGwA2AFcAhwB0AH4AcQBgAGcAaQBAABsAMAAyAAoA8P8QAPj/yP+2/9b/0f+o/57/p/+u/47/ff+A/5X/jf99/3L/d/+E/4f/iP+E/4r/i/+P/5H/mv+Y/57/oP+g/6X/q/+z/7L/u/+5/7H/q/+1/7v/vP/B/8D/tv+s/7T/tP+w/7D/uv+6/6//qf+v/7T/r/+t/6//tf+w/7L/t/+9/7v/tf+1/7j/vv+9/77/w//M/87/z//Q/9L/1f/Z/9z/3f/l/+z/7//v//T/9v/4//z/AQADAAIACAAMAA4ADQARABMAFAAWAB0AIQAfAB8AIgAlACMAJAApAC4AMAAwADAAMwA1ADQANAA2ADgANgA4ADsAPwA/AEAAQQBBAEIAQwBDAEMARwBHAEQAQwBGAEgASABIAEcARgBEAEUARQBFAEMARABDAEEAPwA/AEAAPgA9ADwAPAA6ADgANwA3ADUAMwAxADIAMQAtACsAKgAqACYAJAAjACEAHwAeABwAGgAZABYAEwARABAADgAMAAoACQAHAAQAAQAAAAAA/f/7//n/+P/2//b/9P/x/+//7v/u/+z/6//q/+r/6P/m/+P/4v/h/9//3v/e/93/2//a/9r/2v/Y/9f/1v/V/9X/1P/U/9P/0//S/9H/z//Q/9H/0P/Q/9D/0P/P/8//0P/R/9H/0f/S/9L/0v/S/9P/0//U/9T/1f/V/9X/1v/X/9j/2P/Z/9r/2//a/9v/3P/e/97/3//h/+L/4v/j/+T/5f/m/+f/6P/p/+r/6//s/+3/7v/v/+//8P/y//T/9P/1//b/9//4//n/+v/7//z//f/+////AAAAAAAAAQACAAIABAAFAAYABwAIAAgACAAJAAoACwALAAwADQANAA4ADgAPAA8AEAAQABEAEQASABMAEwATABMAEwATABQAFAAVABUAFQAWABYAFgAVABUAFgAWABYAFgAWABUAFQAVABUAFAAUABQAFAAUABMAEwATABMAEgASABIAEQARABEAEQARABAAEAAQAA8ADwAPAA4ADgAOAA0ADQANAA0ADAALAAsACwALAAoACgAKAAkACQAIAAgACAAHAAcABwAHAAYABgAGAAYABQAFAAUABAAEAAQABAAEAAQAAwADAAMAAwADAAIAAgACAAIAAgACAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
    5.123,
  ],
  scooter: [
    "b31wrqHixvwqA/b/JfOD9NwAnwbsBY4CnwDQAeYEYAYABZoCZAAc/k/8Dft++iX7hfwi/pD/AQESAogCsgJkAsABPwGiANv/Q//E/nD+Mf4i/k/+kv75/mz/tf/y/zYAVwBIACgADwDs/9P/tv+P/4L/jv+W/4f/fP+N/7T/2v/h/8P/uf/K/9v/5//a/8j/zP/b/+H/3f/Z/9z/2//V/8v/v//E/9b/4v/e/9r/2v/c/+r/+/8AAP//+v/u/+T/4v/p/+v/7f/y//X//f8CAAAA/f/7//f/+P/6////BgAMAAoAAAD7//r//P/+/wEABwAQABcAFgANAAoADAAMAAkABgAFAAoAEQAUABAADwAWABwAHgAcABMADgANAA0ACwALAA4AEwAZAB0AHgAdABoAFQAQAAwACwANABEAFAAVABYAFQATABMAFQAVABIADwAOAA0AEAATABAADQANAA0ADAAOABAAEQARAA8ACwAKAAsACwAJAAUAAgACAAMABAAFAAYACgAMAAsACQAEAAMAAgAAAPz/+f/5//z//v8AAAAAAQAEAAYABgAGAAMAAAD9//n/9f/y//H/8f/0//f/+//+////AAAAAAEAAgAAAAAA/v/7//b/8v/u/+7/8P/z//T/9//7//7/AAAAAAAA//////3/+//7//z/+//5//f/9v/4//r//P/8//z//P/+////////////AAAAAP///f/9//3//v/+//3//v///wAAAQACAAEAAAAAAAAAAAABAAIAAQABAAIAAQAAAAAA/////wAAAAABAAIABAAFAAYABgAFAAUABAADAAIAAAAAAAEAAQABAAEAAgADAAMAAgACAAIAAgACAAIAAgADAAUABQAEAAMAAgADAAMAAwADAAIAAgABAAEAAQAAAAAAAQABAAIAAgACAAIAAgACAAIAAgACAAIAAwACAAIAAAAAAAAAAQACAAMAAgADAAMAAgABAAEAAQABAAEAAQABAAIAAwAEAAMAAwADAAMAAwADAAIAAgACAAIAAQABAAIAAgADAAMAAwAEAAQABAADAAMAAgACAAIAAgACAAIAAgADAAQABAAFAAUABQAEAAQABAADAAEAAQABAAEAAgACAAMAAwAEAAQAAwADAAMAAwADAAIAAgABAAIAAgACAAIAAgACAAIAAgACAAMAAwADAAIAAgACAAIAAQABAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
    7.44,
  ],
  duke: [
    "b31xmYgNCegOB1MERvR+/hsENAM4AmoAtv8JAoACAgMqAywC/QCBAI3/6/4m//7++/5q/7P/wP8eALb/6P/3/5H/v/+j/5H/fv9//2v/OP9F/1b/F/8o/0r/K/8u/zH/Hf8a/yH/Cv8V/x7/IP8W/w//EP8j/yD/9v4P/xf/Jv82/yT/Jv8v/zH/PP9A/0L/Tv9S/1b/Uv9h/23/Z/9r/3X/bv94/5D/kP+V/5n/mf+V/6T/rf+x/7n/s/+7/7//vf/H/8n/yf/V/9X/2//j/+b/5f/i/+b/6//v//L/+f/9/wEA+v/5//7//P8AAAIABAAGABAADgAGAAsADQAMAA8ADAAMABAADwATABEAEAAUABUAFAAWABUAEgARAA8AEQAQABMAFAAUABYAFQAUABQAEwARABAADwAPABYAGAATABYAFQARABQAFAAUABUAFAATABQAFQAZABgAFgAYABkAGgAaABwAHQAdAB4AHQAdACAAIQAhACAAIQAhACMAJQAjACYAKAApACsALAAqACwALAAqACsAKwAsACwALgAwADAAMAAxADEAMgAzADMAMwAyADIAMAAvADAAMQAwADAAMgAxADEAMQAwADAAMQAuAC8AMAAuAC0AKwAoACkAKQAoACcAJwAnACYAJwAmACUAJAAjACIAIAAhACEAIAAeABwAGwAaABoAGgAZABcAGAAWABYAFwAVABQAFQATABMAEgAQABAADwAOAA0ADQANAAwADAALAAsACgAJAAgACAAJAAkACAAIAAcABwAGAAUABQAEAAMABAADAAIABAADAAIAAgABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///v////7//v/////////+//3//f/9//3//v/9//3//f/9//z//f/9//z//P/8//z//P/9//z//P/8//z//P/8//z//P/8//z/+//7//v/+//8//v/+//8//v/+//7//v/+//7//r/+//7//v/+//7//v/+//7//r/+//7//v/+v/7//r/+//6//v/+//7//v/+//7//v/+//7//r/+v/6//r/+v/6//r/+v/6//r/+//7//v/+//7//v/+//7//r/+v/7//v/+//7//v/+//7//v/+//7//z//P/8//z/+//8//v/+//8//z//P/8//z//P/8//z//P/9//3//f/9//3//f/9//3//f/9//3//f/+//7//v/+//7//v/+//7//v/+////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
    3.058,
  ],
  car: [
    "b32nDPrp/sTRzG3g4OzI+PgDaA4KFdcU1Q7RBigAQPyc+r76rPum/Mr9+f64/zoAuAAbAUsBJQH8AI8ACQCq/07/G/8X/zb/Yv+s/+j/+P8VAC0AJAAoAC4AGAABAP//AgD+//r///8KABEAFgANAAkADgAOAA8AAwD6//n/BAARAAcA9v/w//X/+v/8//T/5//o//f/AQAKAA4ACgAJAAgAAAD+/wQACQAMAAoAAgD1//D/9v/9/wEAAQD7//H/6f/m/+f/6P/n/+P/3v/Y/9P/zv/O/87/y//K/83/zv/R/9T/z//I/8T/v/+9/77/wP/F/8v/zv/K/8b/xf/F/8n/zf/Q/9P/2P/a/9b/z//M/83/0//Z/9//4f/j/+b/5//l/+P/4f/j/+n/7v/y//f/+f/5//n/+P/1//L/8v/x//L/9P/3//r///8BAAEAAAD9//n/+P/3//b/9v/2//f/+f/8/wAAAgADAAIA/v/4//X/8//y//H/7//u/+//8P/x//P/9f/2//b/9f/x/+z/6//q/+r/6f/p/+r/7P/v/+//7//v/+//7v/u/+z/6v/p/+n/6P/o/+f/5//n/+n/6v/r/+r/6f/o/+f/5//o/+j/6v/q/+v/6//q/+r/6//t/+7/7//x//L/8v/y//H/8f/x//L/8//0//b/+P/4//j/9//2//f/+f/7//v//P/7//v//P/8//v/+//8//z//f/+////AAAAAAAAAAD/////AAAAAAEAAQABAAAAAAAAAAAAAAAAAAAAAQACAAIAAwADAAQABQAFAAQABAAEAAQABQAGAAcACQAKAAoACgAKAAoACgAKAAoACwAMAA0ADgAPABAAEQARABIAEgASABIAEwAUABQAFAAVABYAGAAYABkAGQAYABgAGAAYABgAGQAaABsAHAAdAB0AHQAeAB0AHQAcAB0AHQAeAB4AHgAeAB8AIAAiACMAIwAjACMAIgAhACEAIQAhACIAIgAjACQAJAAlACUAJAAkACMAIwAiACIAIgAiACIAIQAhACAAIAAgACEAIQAgACAAHwAeAB0AHAAcABwAHAAcABsAGwAbABoAGgAaABkAGAAXABYAFgAVABUAFAATABMAEgASABEAEQARABAADwAPAA4ADgANAA0ADAALAAsACgAKAAoACQAJAAgACAAIAAcABwAGAAYABQAFAAUABQAEAAQAAwADAAMAAwACAAIAAgACAAIAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
    4.372,
  ],
  diesel: [
    "b320BHKeCfTVGDb+0fUX7zXyP/k3917zePch/9UGcgpQCxoLEAqPCMoGrAQYAqL//vxb+6f55Pj1+Hb5z/pg/BH+5f92AWUCfgPPA3MDNQOZAqcB8QAeAE//2v5h/iD+K/5m/pD+1v4n/47/0P/l//7/DQA9ADMA+v+//6//uf+5/5D/c/+D/4n/l/+e/5z/rv+9/6n/tP+8/7//2P/g/9H/0P/j/+z/AgAHAAYAAgADAAsAEQAZABsAHAAiACwAKAAmACMAIwApADAANwBDAEAANQAxACUAKgAwAC8ANAA+ADoAMwAvACkANQA5ADEALQAzADYAMgArACgAKgAwADIAKwAmACgALAAsACwAJQAmACYAIQAcABEACQAFAAEAAAAGAAkADAARAA0ACAAFAAAA/f/6//D/6//r/+7/8P/x/+7/6//q/+j/5P/g/9//1//R/8//0P/S/9L/0P/T/9j/2P/a/9n/2f/c/9r/1P/T/9H/0f/R/83/zP/Q/9T/1f/V/9X/2P/c/+D/4f/h/+P/4f/h/+D/3//f/+L/5P/k/+f/5//p/+//9P/5//3//v8AAP//+//5//n/+f/5//n/+v///wEABQAKAA8AFAAYABwAHwAgAB8AGgAUABIAEQAQAA4ADQANABIAFgAZAB4AIwAnACkAKAAnACYAIwAgABsAFQATABEADgANAA0ADQAQABMAFwAaABwAHQAeAB0AGgAVABIADwAKAAcABAABAAAA/v/8//z//f/8//7//v8AAAAAAAAAAAAA///+//v/9v/0//H/7//s/+z/6//r/+n/5//l/+X/5//m/+b/5v/m/+b/5//n/+f/5//m/+X/5P/h/+D/3v/d/93/3f/e/9//4f/h/+H/4f/i/+T/5P/k/+T/5P/k/+X/5f/l/+f/6f/p/+r/6//s/+v/6//r/+z/7v/u/+//8f/y//T/9f/2//f/+f/6//r/+//7//3//P/8//3//v///wAAAAAAAAEAAgADAAQABQAGAAcACAAJAAgACQAJAAoACwALAAwADQANAA0ADQANAA4ADwAOAA4ADQAOAA4ADgANAA0ADQANAA0ADgAPAA8ADwAQABAADwAPAA4ADQAMAAwADAALAAoACwALAAoACgAKAAoACgAKAAkACQAIAAgABwAGAAUABQAFAAQABAAEAAUABQAGAAYABgAGAAUABQAEAAMAAwADAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
    5.172,
  ],
  big: [
    "b31pM2PoTfmtCiUGMgRcAiP4KOiZ4Pbh4+XQ6H7sMvCN9Hn5+P08AXsDLAX5Be4FMwWXBJEDfQJeAXMAFwBaAN0AEgFVAbkBLQJTAj0C3QE2AYsAAABS/4X+/v3C/Z39dv2b/fD9Pf50/sf+E/9L/4L/of+k/4j/hP+K/4X/a/9W/1D/W/90/4j/mf+u/8b/0//f/+z//v8AAPj/7v/k/+j/8f/t/9P/xP/C/8j/x//H/8b/uv+0/7j/vv/A/8j/zP/C/7H/s//D/8//1P/a/+L/5//v//P/9//6/wMADgAWABsAIAAkACUAKAAnACkALQAuACkAJgAoACsAKQAkACAAGwAaABkAFgAQABIAGAAbABoAGgAYAA8ABgAAAPv/9f/0//T/8//y//b/+v/2/+z/4v/b/9P/zf/F/8D/vP+7/7r/uv+7/7r/tf+u/6n/o/+g/57/mf+R/47/kP+U/5b/mf+c/53/of+m/6r/q/+u/67/q/+o/6j/q/+r/6r/q/+u/7H/tf+6/77/xP/K/9D/0f/R/9L/0//T/9L/0v/S/9T/1v/Y/97/6P/y//v/AgALABIAFwAaABsAGgAaABwAHAAcAB0AHwAiACgAMAA4AD8ARgBMAE8AUgBVAFYAUwBPAEwASwBKAEoASgBLAE0AUQBVAFgAWwBcAF0AXABcAFsAWwBZAFUAUQBPAE8ATQBMAEwATABNAE4ATwBQAE8ATgBLAEcARABBAD8APAA5ADgANgAzADEAMAAtACwAKwAqACcAJQAkACIAHwAcABgAEwAPAAoABgADAAIAAAD///7//f/8//v/+v/3//X/9f/0//P/8f/w//D/8P/w//D/7//u/+3/6//q/+r/6v/r/+r/6v/r/+z/7P/s/+z/7P/s/+z/7P/s/+z/7P/t/+7/8P/z//b/+P/5//r//P/+////AAAAAAIAAwAFAAcACAAKAAwADgAPABAAEgAUABUAFgAYABkAGgAbABwAHgAfACEAIgAjACQAJgAoACgAKQApACkAKgAqACoAKgArACsAKwAsAC0ALgAvAC8AMAAxADIAMwAyADIAMQAxADAAMAAvAC4ALQAtAC0ALQAuAC4ALQArACkAKAAmACQAIgAgAB8AHgAdABwAGwAbABoAGgAaABoAGQAZABcAFgAVABMAEgAQAA8ADgANAAwADAALAAsACwALAAoACQAIAAcABgAFAAUABAADAAMAAgACAAIAAgACAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
    1.781,
  ],
}; //PIPES
const W = () =>
  `const CORE=${CORE};registerProcessor("engine",class extends AudioWorkletProcessor{static get parameterDescriptors(){return [{name:"rpm",defaultValue:900,minValue:200,maxValue:14000,automationRate:"k-rate"},{name:"load",defaultValue:0,minValue:0,maxValue:1,automationRate:"k-rate"}]}constructor(){super();this.c=CORE(sampleRate);this.on=1;this.port.onmessage=e=>{if(e.data===0)this.on=0;else this.c.set(e.data)}}process(_,o,p){this.c.run(o[0][0],p.rpm[0],p.load[0]);return !!this.on}});`;
let ready = null;
export const loadEngine = (A) =>
  (ready ||= (async () => {
    // a page opened by double-click may not load a blob here, but it may load a data address; the online page the other way round
    if (!A.audioWorklet) return false;
    const u = URL.createObjectURL(new Blob([W()], { type: "text/javascript" }));
    try {
      for (const a of ["data:text/javascript;charset=utf-8," + encodeURIComponent(W()), u])
        try {
          await A.audioWorklet.addModule(a);
          return true;
        } catch {}
      return false;
    } finally {
      URL.revokeObjectURL(u);
    }
  })());
const IR = new Map();
export function pipe(A, k) {
  let b = IR.get(k);
  if (b) return b;
  const [c, m] = PIPES[k] || ["", 1],
    s = atob(c),
    n = s.length >> 1;
  if (!n) return null;
  const x = new Float32Array(n),
    r = 24000 / A.sampleRate,
    N = Math.floor((n - 1) / r);
  for (let i = 0; i < n; i++) {
    const v = s.charCodeAt(i * 2) | (s.charCodeAt(i * 2 + 1) << 8);
    x[i] = ((v > 32767 ? v - 65536 : v) / 32768) * m;
  }
  b = A.createBuffer(1, N, A.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < N; i++) {
    const t = i * r,
      c = Math.round(t);
    let y = 0;
    for (let j = Math.max(0, c - 8); j <= Math.min(n - 1, c + 8); j++) {
      const u = t - j;
      y += x[j] * (u ? (Math.sin(Math.PI * u) / (Math.PI * u)) * (0.5 + 0.5 * Math.cos((Math.PI * u) / 9)) : 1);
    }
    d[i] = y * r;
  }
  /* the filter was measured at 24 kHz; the sound card has its own rate */ IR.set(k, b);
  return b;
}
