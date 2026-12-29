// Two games find each other through the buttons and the two codes, then walk, drive, write and speak.
import { expect, test } from "@playwright/test";
import { serveDist } from "./support/server.js";

test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  },
});

test("two players meet and talk", async ({ browser }) => {
  const server = await serveDist();
  const er = [];
  /** One check with its measured value; the test goes on after a failed one. */
  const ok = (name, condition, value = "") =>
    expect.soft(Boolean(condition), `${name} ${typeof value === "string" ? value : JSON.stringify(value)}`).toBe(true);
  const open = async (who) => {
    const c = await browser.newContext({
        viewport: { width: 800, height: 450 },
        permissions: ["microphone"],
        serviceWorkers: "block",
      }),
      p = await c.newPage();
    p.on("pageerror", (e) => er.push(who + " " + e.message.slice(0, 200)));
    p.on(
      "console",
      (m) => m.type() === "error" && !/favicon|404/.test(m.text()) && er.push(who + " " + m.text().slice(0, 200)),
    );
    await p.addInitScript(() => {
      try {
        localStorage.setItem("narayanghat-save-v1-gfx", "low");
        localStorage.setItem("narayanghat-save-v1-v", "11");
      } catch {}
    });
    await p.goto(server.url);
    await p.waitForFunction(() => window.G && !document.getElementById("go").hidden, null, { timeout: 50000 });
    await p.evaluate((w) => {
      VIEW.renderer.render = () => {};
      if (w === "richa") document.querySelector('[data-who="richa"]').click();
      document.getElementById("play").click();
    }, who);
    return p;
  };
  const [A, B] = await Promise.all([open("saurav"), open("richa")]),
    menu = (p) =>
      p.evaluate(() => {
        dispatchEvent(new KeyboardEvent("keydown", { code: "Escape" }));
        dispatchEvent(new KeyboardEvent("keyup", { code: "Escape" }));
      }),
    press = (p, t) => p.locator("#friend button", { hasText: t }).click();
  for (const p of [A, B]) {
    await menu(p);
    await p.locator("#frb").click();
    await p.locator("#friend.on").waitFor();
  }
  await A.locator("#friend input").fill("Hari");
  await press(A, "Invite a friend");
  const code = await A.locator("#friend textarea").first().inputValue();
  ok("the invitation is short enough for a chat message", code.length < 900, code.length + " signs");
  await press(B, "I have an invitation");
  await B.locator("#friend textarea").fill("CHITWAN-abc");
  await press(B, "Make my answer");
  await B.waitForTimeout(700);
  ok(
    "a broken code is explained",
    /not complete|not a code/.test(await B.locator("#friend .fn").textContent()),
    await B.locator("#friend .fn").textContent(),
  );
  await B.locator("#friend textarea").fill(" " + code.slice(0, 80) + "\n" + code.slice(80) + " ");
  await press(B, "Make my answer");
  await B.locator("#friend textarea[readonly]").waitFor({ timeout: 9000 });
  const ans = await B.locator("#friend textarea[readonly]").inputValue();
  await A.locator("#friend textarea").nth(1).fill(ans);
  await press(A, "Connect");
  const t0 = Date.now(),
    joined = await Promise.all(
      [A, B].map((p) =>
        p
          .locator("#friend h2", { hasText: "You are playing with" })
          .waitFor({ timeout: 20000 })
          .then(
            () => 1,
            () => 0,
          ),
      ),
    );
  ok("both are connected", joined[0] && joined[1], `${Date.now() - t0} ms`);
  if (!joined[0]) return;
  await A.waitForTimeout(600);
  ok(
    "names arrive",
    /Richa/.test(await A.locator("#friend h2").textContent()) &&
      /Hari/.test(await B.locator("#friend h2").textContent()),
  );
  for (const p of [A, B]) await press(p, "Turn my microphone on");
  await A.waitForTimeout(1500);
  for (const p of [A, B]) {
    await press(p, "Back to the game");
    await p.locator("#resume").click();
  }
  const F = (p, f, a) => p.evaluate(`(${f})(${JSON.stringify(a ?? null)})`);
  await F(A, "async()=>{await G.w.ensure(-474,-905);G.p.x=-474;G.p.z=-905;G.p.y=G.w.surface(-474,-905,1e4)}");
  await B.waitForTimeout(3500);
  await F(B, "async()=>{await G.w.ensure(-474,-900);G.p.x=-474;G.p.z=-900;G.p.y=G.w.surface(-474,-900,1e4)}");
  await B.waitForTimeout(5000);
  const see = await F(
    B,
    "()=>{const m=G.scene.children.filter(o=>/^s_/.test(o.userData.who||'')&&!G.peds.some(q=>q.m===o));return m.map(o=>[+o.position.x.toFixed(2),+o.position.z.toFixed(2),o.visible])}",
  );
  const at = await F(A, "()=>[+G.p.x.toFixed(2),+G.p.z.toFixed(2)]");
  ok(
    "Richa sees Hari where he stands",
    see.some((s) => Math.hypot(s[0] - at[0], s[1] - at[1]) < 0.3 && s[2]),
    { see, at },
  );
  const L = (p) => F(p, "()=>{const o=G.mate;return o&&Math.hypot(o.x-G.p.x,o.z-G.p.z)}");
  const V = (p, n) =>
    F(
      p,
      "async n=>{return window.FRIEND?.voice?{lv:Math.max(...await Promise.all([0,150,300,450,600,750,900,1050].map(t=>new Promise(r=>setTimeout(()=>r(FRIEND.voice.level()),t))))),...FRIEND.voice.probe()}:null}",
      n,
    );
  // loudness changes gently, and on a slow machine it takes a while
  const heard = async (p, good) => {
    let v;
    for (let i = 0; i < 12; i++) if (good((v = (await V(p)) || {}))) break;
    return [good(v), v];
  };
  ok(
    "his voice is heard close by, from his mouth",
    ...(await heard(B, (v) => v.lv > 0.01 && v.near > 0.6 && v.phone < 0.05)),
  );
  ok("and hers by him", ...(await heard(A, (v) => v.lv > 0.01 && v.near > 0.6)));
  await F(
    A,
    "()=>{const k=t=>dispatchEvent(new KeyboardEvent(t,{code:'KeyW',bubbles:true}));k('keydown');setTimeout(()=>k('keyup'),3500)}",
  );
  const tr = await F(
    B,
    "async()=>{const r=[];const m=FRIEND.m;for(let i=0;i<40;i++){await new Promise(q=>setTimeout(q,60));r.push([m.position.x,m.position.z,m.userData.B.lL.quaternion.x])}return [Math.max(...r.map(q=>q[2]))-Math.min(...r.map(q=>q[2])),Math.hypot(r.at(-1)[0]-r[0][0],r.at(-1)[1]-r[0][1])]}",
  );
  ok("she sees him walk, legs moving", tr[0] > 0.1 && tr[1] > 0.2, tr);
  await F(A, "()=>FRIEND.text('Namaste <b>x</b>')");
  await B.waitForTimeout(400);
  ok(
    "a message arrives as plain text",
    await F(
      B,
      "()=>{const s=document.getElementById('say');return !s.hidden&&/Hari/.test(s.textContent)&&s.textContent.includes('<b>x</b>')}",
    ),
  );
  await F(A, "()=>{const v=G.addVehicle('bike',G.p.x+1.2,G.p.z,0,null,77);G.enter(v)}");
  await B.waitForTimeout(1500);
  ok(
    "he gets on a motorbike and she sees it",
    await F(
      B,
      "()=>!!FRIEND.car&&FRIEND.car.userData.vk==='bike'&&FRIEND.car.position.distanceTo(FRIEND.m.position)<1.5",
    ),
    await F(
      B,
      "()=>FRIEND.car&&[FRIEND.car.userData.vk,+FRIEND.car.position.distanceTo(FRIEND.m.position).toFixed(2)]",
    ),
  );
  await F(A, "()=>{const v=G.p.veh;G.p.x=v.x=v.x+200}").catch(() => {});
  await F(B, "()=>{for(const s of FRIEND.buf)s.p[0]+=200;FRIEND.m.position.x+=200;FRIEND.voice.place()}");
  await B.waitForTimeout(900);
  ok("far away it becomes a phone call", ...(await heard(B, (v) => v.phone > 0.2 && v.near < 0.1)));
  await F(
    B,
    "()=>{for(const o of [null,1,'x',{t:'s'},{t:'s',p:[1/0,'a',{}],q:[],b:Array(68).fill('x'),h:[]},{t:'s',w:'__proto__',p:[1,2,3],q:[0,0,0,1],h:[0,1,0],b:Array(68).fill(0),f:'constructor',v:['constructor',1e99]},{t:'say',s:{}},{t:'time',h:NaN},{t:'d',d:{type:'offer',sdp:'x'}}])FRIEND.got(o);FRIEND.buf=FRIEND.buf.slice(-1);FRIEND.step(0.016)}",
  );
  await B.waitForTimeout(500);
  ok(
    "nonsense from the other side does no harm",
    await F(B, "()=>Number.isFinite(FRIEND.m.position.x)&&Number.isFinite(G.time)"),
  );
  await F(A, "()=>FRIEND.leave()");
  await B.waitForTimeout(800);
  ok(
    "leaving removes the friend and the microphone",
    await F(B, "()=>!FRIEND.on&&!FRIEND.m&&!FRIEND.car&&!G.mate&&!FRIEND.mine"),
  );
  ok("no errors", !er.length, er.slice(0, 5));
  server.close();
});
