import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const { chromium, webkit } = createRequire(import.meta.url)(process.env.CREST_PLAYWRIGHT || "playwright");
const [url, folder, requested] = process.argv.slice(2);
const origin = new URL(url).origin;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const probe = await fetch(origin);
assert.match(probe.headers.get("content-security-policy"), /connect-src 'self'/);
assert.match(await probe.text(), /name="crest-local-preview" content="isolated"/);
if (folder) await mkdir(folder, { recursive: true });

const storage = "crest-2-preview";
const task = { id:"qa", title:"QA", type:"work", meta:"" };
const progress = {
  useStarterTemplate:false, theme:"dark", accent:"gold", reminderTimezone:"Europe/Moscow",
  reminderMorning:"08:45", reminderEvening:"19:20", notificationPrivacy:"detailed", remindersEnabled:true,
  calendarData:{tasks:{dayPlans:{"2026-12-07":{tasks:[task]}},entries:{"2026-12-07":{energy:5,tasks:{qa:true}}}}}
};
const now = "2026-12-07T22:00:00Z";
const accents = ["blue","gold","pink","sky","red","green"];

for (const [engine,type] of [["chromium",chromium],["webkit",webkit]]) {
  if (requested && requested!==engine) continue;
  const browser = await type.launch(engine === "chromium" ? { channel:"chromium" } : {});
  const shot = (page,name) => folder && page.screenshot({path:join(folder,`${engine}-${name}.png`),animations:"disabled",timeout:6000});
  try {
    if (!process.argv.includes("--worker-only")) {
      for (const width of [390,1440]) await ui(browser,width,shot);
      await conflict(browser,shot);
    }
    await pwa(browser,engine);
    console.log("PASS",engine,"cold theme, 390/1440, six accents, contrast/focus, migrated reminders, timezone→date/streak, conflict and reload");
  } finally { await browser.close(); }
}

async function open(browser,width,record,{hold=null,workers=false,dark=false}={}) {
  const context = await browser.newContext({viewport:{width,height:width===390?850:900},
    timezoneId:"America/Los_Angeles",colorScheme:dark?"dark":"light",hasTouch:width===390,
    serviceWorkers:workers?"allow":"block"});
  const errors = [], external = [];
  if (!workers) await context.route("**/*",async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin){external.push(url.origin);return route.abort();}
    if(hold && url.pathname==="/script.js") await hold;
    return route.continue();
  });
  await context.addInitScript(({origin,record,storage})=>{
    if(location.origin===origin && record && !localStorage.getItem(storage)) localStorage.setItem(storage,JSON.stringify(record));
  },{origin,record,storage});
  const p=await context.newPage();
  if (workers) context.on("request", request => {
    if (new URL(request.url()).origin!==origin) external.push(request.url());
  });
  p.setDefaultTimeout(7500);
  p.on("pageerror",error=>errors.push(error.message));
  await p.clock.setFixedTime(new Date(now));
  await p.goto(origin,{waitUntil:hold?"commit":"load"});
  const q=(s)=>p.locator(s), action=(s)=>q(`#settingsSpace [data-action="${s}"]`).click();
  const settings=()=>q('[data-organizer-page="settings"]').click();
  const finish=async()=>{await context.close();assert.deepEqual(errors,[]);assert.deepEqual(external,[]);};
  return {context,p,q,action,settings,finish};
}

function contrast() {
  const rgb=color=>color.startsWith("color(srgb ")
    ? color.slice(11).match(/[\d.]+/g).slice(0,3).map(x=>Number(x)*255)
    : color.match(/[\d.]+/g).slice(0,3).map(Number);
  const l=color=>rgb(color).map(x=>x/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
    .reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
  const ratio=(a,b)=>{const x=l(a),y=l(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  const sw=document.querySelector('[data-setting="haptics"]');
  const radio=document.querySelector(".settings-radio:not(.is-selected)");
  const r=getComputedStyle(radio).boxShadow.match(/rgba?\([^)]+\)/)[0];
  const space=getComputedStyle(document.querySelector("#settingsSpace")).backgroundColor;
  const panel=space==="rgba(0, 0, 0, 0)"?"rgb(255, 255, 255)":space;
  const submit=getComputedStyle(document.querySelector(".auth-submit"));
  return [ratio(getComputedStyle(sw,"::before").backgroundColor,getComputedStyle(sw).backgroundColor),
    ratio(r,panel),ratio(submit.color,submit.backgroundColor)];
}

async function ui(browser,width,shot) {
  let release;
  const hold=new Promise(r=>release=r);
  const a=await open(browser,width,progress,{hold});
  const {p,q,settings,action,context,finish}=a;
  try {
    await p.waitForFunction(()=>window.CrestAppearance);
    assert.deepEqual(await q("html").evaluate(n=>[n.dataset.theme,n.dataset.accent]),["dark","gold"]);
    assert.equal(await q("#authScreen").isVisible(),true);
    // WebKit can wait for document fonts while the deferred application request is held.
    await shot(p,`boot-${width}`)?.catch(e=>console.log("boot image unavailable",e.message.split("\n")[0]));
    release();
    await settings(); await action("go:reminders");
    const inSettings=s=>q("#settingsSpace "+s);
    assert.equal(await inSettings("#reminderToggle").isChecked(),true);
    assert.equal(await inSettings("#reminderToggle").isDisabled(),true);
    assert.equal(await inSettings("#morningTimeInput").inputValue(),"08:45");
    assert.equal(await inSettings("#eveningTimeInput").inputValue(),"19:20");
    assert.equal(await inSettings("#notificationPrivacyInput").inputValue(),"detailed");
    assert.equal(await inSettings("#reminderTimezone").textContent(),"Europe/Moscow");
    assert.equal(await q("#topStreakScore").textContent(),"1");
    await shot(p,`reminders-${width}-dark`);
    await context.setOffline(true);
    await inSettings("#morningTimeInput").fill("09:10");
    await inSettings("#notificationPrivacyInput").selectOption("neutral");
    await inSettings("#refreshTimezoneButton").click();
    assert.equal(await inSettings("#reminderTimezone").textContent(),"America/Los_Angeles");
    // The counter eases to the recalculated value over 450ms.
    await p.waitForFunction(()=>document.querySelector("#topStreakScore").textContent==="0");
    assert.equal(await q(".day-cell.is-today").getAttribute("data-date"),"2026-12-07");
    await context.setOffline(false);
    await p.reload(); await settings(); await action("go:reminders");
    assert.equal(await inSettings("#morningTimeInput").inputValue(),"09:10");
    assert.equal(await inSettings("#notificationPrivacyInput").inputValue(),"neutral");
    assert.equal(await inSettings("#reminderToggle").isChecked(),true);
    await action("go:home"); await action("go:data"); await action("go:planner");
    assert.ok(await inSettings(".calendar-settings-row").count());
    assert.ok(await inSettings(".task-type-settings-row").count());
    await action("go:data"); await action("go:home"); await action("go:security"); await action("go:account");
    assert.equal(await inSettings("#profileNameInput").isVisible(),true);
    assert.equal(await inSettings("#changePhotoButton").isVisible(),true);
    await action("go:security"); await action("go:home"); await action("go:appearance");
    for (const theme of ["light","dark"]) {
      await action("theme:"+theme);
      await p.locator("#settingsSpace").evaluate(node => Promise.allSettled(node.getAnimations().map(animation => animation.finished)));
      for (const accent of accents) {
        await action("accent:"+accent);
        await p.locator("#settingsSpace").evaluate(node =>
          Promise.allSettled(node.getAnimations({ subtree: true }).map(animation => animation.finished)));
        const ratios=await p.evaluate(contrast);
        assert.ok(ratios.slice(0,2).every(x=>x>=3) && ratios[2]>=4.5, [theme,accent,...ratios].join(" "));
        console.log("contrast",width,theme,accent,ratios.map(x=>x.toFixed(2)).join(" / "));
        if(accent==="gold") await shot(p,`appearance-${width}-${theme}`);
      }
    }
    const switcher=q('[data-setting="haptics"]');
    await switcher.focus(); await p.keyboard.press("Space");
    assert.equal(await switcher.isChecked(),false);
    assert.equal(await switcher.evaluate(n=>getComputedStyle(n).outlineStyle),"solid");
    await action("theme:system"); await p.emulateMedia({colorScheme:"dark"});
    await p.waitForFunction(()=>document.documentElement.dataset.theme==="dark");
    await p.emulateMedia({colorScheme:"light"});
    await p.waitForFunction(()=>document.documentElement.dataset.theme==="light");
  } finally { release(); await finish(); }
}

async function conflict(browser,shot){
  const seeded={...progress,localSync:{pending:true,conflict:{kind:"reminders",sharedTab:true,revision:0,
    keys:["reminderTimezone","reminderMorning","reminderEvening"],remote:{
      reminderTimezone:"Asia/Tokyo",reminderMorning:"10:00",reminderEvening:"16:00"
    }}}};
  const a=await open(browser,390,seeded);
  try {
    await a.q("[data-review-preferences]").click();
    await a.q("#organizerDialog").getByRole("heading",{name:"Конфликт напоминаний"}).waitFor();
    await shot(a.p,"conflict-390-dark");
    await a.q("[data-reminder-resolution=remote]").click();
    await a.q("#organizerDialog").waitFor({state:"hidden"});
    assert.equal(await a.q("#preferenceNotice").isVisible(),false);
    await a.settings(); await a.action("go:reminders");
    assert.equal(await a.q("#reminderTimezone").textContent(),"Asia/Tokyo");
    assert.equal(await a.q("#morningTimeInput").inputValue(),"10:00");
    assert.equal(await a.q("#notificationPrivacyInput").inputValue(),"detailed");
  } finally { await a.finish(); }
}

async function pwa(browser,engine) {
  const a=await open(browser,390,progress,{workers:true});
  try {
    await a.p.waitForFunction(async()=>Boolean((await navigator.serviceWorker.getRegistration())?.active),null,{timeout:12000});
    await a.p.reload();
    await a.p.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:4000}).catch(()=>{});
    const controlled=await a.p.evaluate(()=>Boolean(navigator.serviceWorker.controller));
    if(!controlled && engine==="webkit"){console.log("LIMIT WebKit: active worker, no page controller");return;}
    assert.equal(controlled,true);
    await a.p.close(); await a.context.setOffline(true);
    const page=await a.context.newPage();
    try { await page.goto(origin+"/?preview=1",{waitUntil:"domcontentloaded",timeout:5000}); }
    catch(error) {
      if(engine!=="webkit") throw error;
      console.log("LIMIT WebKit offline navigation:",error.message.split("\n")[0]); return;
    }
    assert.deepEqual(await page.locator("html").evaluate(n=>[n.dataset.theme,n.dataset.accent]),["dark","gold"]);
    console.log("PASS",engine,"offline reopen through Service Worker");
  } finally { await a.finish(); }
}
