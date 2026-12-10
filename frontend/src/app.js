/* บันทึกสะเก็ดเงิน — app logic, carried over from the Claude artifact.
   Website changes: data is loaded from and saved to the backend (Supabase), only the changed records are sent;
   meal photos are analysed by the backend (/api/analyze-meal) instead of the viewer's Claude account. */
export function startApp({ api, user, signOut }) {
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const n=parseFloat(v);return Number.isFinite(n)?n:null};
const fmt=(n,d=1)=>n==null?'–':Number(n).toLocaleString('th-TH',{maximumFractionDigits:d});
const thDate=iso=>{try{return new Date(iso+'T00:00:00').toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'2-digit'})}catch(e){return iso}};
const today=()=>{const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)};
const EMPTY=()=>({profile:null,entries:[],exlog:[],dlog:[]});
let S=EMPTY(),synced=EMPTY(),loaded=false,view='home',editId=null,delArm=null,saveChain=Promise.resolve(),preset=null,importMsg=null;

const CONDS=[['dm','เบาหวาน'],['ht','ความดันโลหิตสูง'],['lipid','ไขมันในเลือดสูง'],['fatty','ไขมันพอกตับ'],['psa','ข้ออักเสบสะเก็ดเงิน (แพทย์วินิจฉัยแล้ว)']];
const TX=[['topical','ยาทา'],['photo','ฉายแสง'],['mtx','เมโทเทรกเซต (Methotrexate)'],['oral','ยารับประทานอื่น เช่น อะซิเทรติน ไซโคลสปอริน'],['bio','ยาฉีดชีวภาพ'],['wt','ยาช่วยลดน้ำหนักที่แพทย์สั่ง']];
const TRIG=[['stress','ความเครียด'],['alcohol','ดื่มแอลกอฮอล์'],['infect','ไม่สบาย/ติดเชื้อ'],['injury','ผิวถูกขีดข่วน/บาดเจ็บ'],['sleep','นอนน้อย'],['med','เปลี่ยนยา'],['weather','อากาศแห้ง/ร้อน']];
const SEV=['ไม่มี','เล็กน้อย','ปานกลาง','มาก','มากที่สุด'];

/* icons (stroke, 24px) */
const P={
 skin:'<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
 scale:'<rect x="3" y="4" width="18" height="16" rx="4"/><path d="M8 10a4 4 0 0 1 8 0"/><path d="M12 10l1.6-2.2"/>',
 tape:'<path d="M4 7h16v10H4z"/><path d="M8 7v4M12 7v3M16 7v4"/>',
 itch:'<path d="M5 19c3-1 4-4 4-7M10 19c2-1 3-4 3-7M15 19c2-1 3-4 3-7"/><path d="M6 6l2 2M12 4v3M18 6l-2 2"/>',
 joint:'<circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/><path d="M9 9l6 6"/>',
 heart:'<path d="M20.8 8.6a5 5 0 0 0-8.8-3.2 5 5 0 0 0-8.8 3.2c0 5.4 8.8 10.4 8.8 10.4s8.8-5 8.8-10.4z"/><path d="M3.6 12h4l2-3 3 6 2-3h5.8"/>',
 run:'<circle cx="14" cy="4.5" r="1.8"/><path d="M9 20l3-6 3 2v5"/><path d="M6 11l3-3h5l2 4 3 1"/>',
 mind:'<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.5 15c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8"/>',
 doc:'<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h4"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 steth:'<path d="M6 3v6a4 4 0 0 0 8 0V3"/><path d="M10 13v2a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="11" r="2"/>',
 alert:'<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5h.01"/>',
 leaf:'<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l7-7"/>',
 star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
 pill:'<rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/>',
 shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',
 food:'<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0z"/><path d="M8 7.5c0-1.5 1-2 1-3.5M12 7.5c0-1.5 1-2 1-3.5M16 7.5c0-1.5 1-2 1-3.5"/>',
 camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
 out:'<path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
};
const ic=k=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;

function status(t,err){const s=$('#status');if(s){s.textContent=t;s.className=err?'err':''}}

/* ---- saving: send only what changed since the last successful save ---- */
const snap=o=>JSON.parse(JSON.stringify(o));
const COLS=['entries','exlog','dlog'];
function diff(a,b){
  const body={upsert:{},remove:{}};let any=false;
  if(b.profile&&JSON.stringify(a.profile)!==JSON.stringify(b.profile)){body.profile=b.profile;any=true}
  for(const k of COLS){
    const old=new Map((a[k]||[]).map(x=>[x.id,JSON.stringify(x)])),seen=new Set();
    const up=(b[k]||[]).filter(x=>{seen.add(x.id);return old.get(x.id)!==JSON.stringify(x)});
    const rm=[...old.keys()].filter(id=>!seen.has(id));
    if(up.length){body.upsert[k]=up;any=true}
    if(rm.length){body.remove[k]=rm;any=true}
  }
  return any?body:null;
}
const SAVEERR={session_expired:'หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่',network:'บันทึกขึ้นระบบไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่ (ข้อมูลยังอยู่ในหน้านี้ จะส่งอีกครั้งเมื่อบันทึกครั้งถัดไป)',too_large:'ข้อมูลมากเกินไปในครั้งเดียว กรุณาลองใหม่'};
function save(){
  (S.dlog||[]).forEach(x=>{if(x.thumb&&dayGap(x.date,today())>14)x.thumb=null}); // keep meal photos for 14 days only
  if(!loaded)return;
  saveChain=saveChain.then(async()=>{
    const now=snap(S),body=diff(synced,now);
    if(body)await api.patchState(body);
    synced=now;status('บันทึกแล้ว');
  }).catch(e=>status(SAVEERR[e&&e.code]||'บันทึกขึ้นระบบไม่สำเร็จ กรุณาลองใหม่',true));
}
window.addEventListener('beforeunload',e=>{if(loaded&&diff(synced,S)){e.preventDefault();e.returnValue=''}});

const sorted=()=>[...S.entries].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
/* birth year in B.E. or C.E.; a number up to 120 is read as an age already. Anything that does not give 10-120 years is ignored. */
function ageOf(v){const y=num(v);if(!y)return null;const a=y<=120?y:new Date().getFullYear()-(y>2400?y-543:y);return a>=10&&a<=120?Math.round(a):null}
function age(){return ageOf(S.profile?.birthYear)}
function bmi(w){const h=num(S.profile?.height);return w&&h?w/((h/100)**2):null}
function bmiCat(b){if(b==null)return'';if(b<18.5)return'น้ำหนักน้อย';if(b<23)return'ปกติ';if(b<25)return'น้ำหนักเกิน';if(b<30)return'อ้วนระดับ 1';return'อ้วนระดับ 2'}
function waistLimit(){return S.profile?.sex==='m'?90:80}
function lastWith(list,k){for(let i=list.length-1;i>=0;i--)if(list[i][k]!=null&&list[i][k]!=='')return list[i];return null}

/* ---- suggestion rules: unchanged ---- */
function advice(){
  const L=sorted(),out=[],p=S.profile||{},c=p.conds||[],tx=p.tx||[];
  const add=(lv,t,d,tag)=>out.push({lv,t,d,tag});
  if(!L.length){add('self','เริ่มบันทึกครั้งแรก','บันทึกสัปดาห์ละครั้งใช้เวลาประมาณ 2 นาที แล้วแอปจะเริ่มให้คำแนะนำตามข้อมูลของคุณ','เริ่มต้น');return out}
  const e=L[L.length-1],prev=L.length>1?L[L.length-2]:null,first=L[0];
  const bsa=num(e.bsa),w=num(e.weight)??num(lastWith(L,'weight')?.weight),b=bmi(w),waist=num(e.waist)??num(lastWith(L,'waist')?.waist);
  // urgent
  if(e.fever&&(e.wide||e.pus))add('urgent','ไปโรงพยาบาลทันที หรือโทร 1669','มีไข้ร่วมกับผื่นแดงทั่วตัวหรือตุ่มหนอง อาจเป็นสะเก็ดเงินชนิดรุนแรงที่ต้องรักษาเร่งด่วน','ฉุกเฉิน');
  else if(e.wide||e.pus)add('doctor','ควรพบแพทย์ภายใน 1–2 วัน','ผื่นแดงลามกว้างหรือมีตุ่มหนองเกิดขึ้นใหม่ อาจเป็นสะเก็ดเงินชนิดรุนแรง ควรให้แพทย์ตรวจโดยเร็ว หากมีไข้ให้ไปโรงพยาบาลทันที','ผิวหนัง');
  if(e.q2a||e.q2b)add('doctor','ดูแลใจ: ควรคุยกับแพทย์หรือผู้เชี่ยวชาญ','คำตอบแบบคัดกรอง 2 คำถามบ่งว่าอาจมีภาวะซึมเศร้า กรมการแพทย์ระบุว่าปัญหาสุขภาพจิตเป็นโรคร่วมของสะเก็ดเงิน ลองทำแบบประเมิน 9 ข้อของกรมสุขภาพจิตหรือรามาธิบดี และแจ้งแพทย์ในการนัดครั้งถัดไป หรือโทรสายด่วนสุขภาพจิต 1323 (ฟรี 24 ชั่วโมง) หากมีความคิดทำร้ายตัวเองให้โทร 1323 หรือ 1669 ทันที','ใจ');
  // skin
  if(bsa!=null&&bsa>=10)add('doctor','ผื่นกินพื้นที่มาก ควรปรึกษาแพทย์ผิวหนัง','ผื่นประมาณ '+fmt(bsa,0)+'% ของผิว แพทย์ผิวหนังระบุว่าผื่นเกิน 10% อาจพิจารณายารับประทานหรือฉายแสง และบางรายใช้ยาฉีดชีวภาพ ถามแพทย์ว่าแบบไหนเหมาะกับคุณ','ผิวหนัง');
  const pb=num(prev?.bsa);
  if(prev&&bsa!=null&&pb!=null&&bsa>=pb*1.5&&bsa-pb>=3)add('doctor','ผื่นกำเริบจากครั้งก่อน','พื้นที่ผื่นเพิ่มจาก '+fmt(pb,0)+'% เป็น '+fmt(bsa,0)+'% ทบทวนสิ่งกระตุ้นในสัปดาห์นี้ เช่น ความเครียด การนอนไม่พอ แอลกอฮอล์ บุหรี่ การแกะเกา และติดต่อแพทย์หากไม่ดีขึ้น (แอปเตือนเมื่อผื่นเพิ่ม 50% และอย่างน้อย 3%)','ผิวหนัง');
  if(num(e.itch)>=7)add('doctor','คันมาก','ระดับคัน '+e.itch+'/10 (แอปถือว่า 7 ขึ้นไปคือคันมาก) ปรึกษาแพทย์เรื่องการควบคุมอาการคัน ทาครีมหรือโลชั่นให้ความชุ่มชื้นวันละ 2–3 ครั้ง ตัดเล็บสั้น และหลีกเลี่ยงการเกา','ผิวหนัง');
  if((e.joint==='stiff'||e.joint==='swell')&&!c.includes('psa'))add('doctor','ตรวจคัดกรองข้ออักเสบสะเก็ดเงิน','ปวดข้อร่วมกับข้อติดตอนเช้าหรือข้อบวม อาจเป็นข้ออักเสบสะเก็ดเงิน ซึ่งต้องรักษาเร็ว หากปล่อยไว้อาจทำให้ข้อพิการ แจ้งแพทย์เพื่อพิจารณาส่งพบแพทย์โรคข้อ','ข้อ');
  if(e.meds==='some'||e.meds==='none')add('doctor','ใช้ยาไม่ครบตามสั่ง','ใช้ยาตามคำสั่งแพทย์อย่างเคร่งครัด และพบแพทย์ติดตามต่อเนื่อง อย่าหยุดหรือลดยาเอง หากลืม มีผลข้างเคียง หรือมีปัญหาค่าใช้จ่าย ให้ปรึกษาแพทย์หรือเภสัชกร','ยา');
  if(tx.includes('mtx')&&num(e.alcohol)>0)add('doctor','ผู้ใช้ยาเมโทเทรกเซตควรงดแอลกอฮอล์','แอลกอฮอล์เป็นปัจจัยกระตุ้นให้สะเก็ดเงินกำเริบ และในผู้ใช้ยาเมโทเทรกเซต ความอ้วน เบาหวาน และความดันสูงสัมพันธ์กับพังผืดในตับ แจ้งแพทย์เรื่องการดื่มของคุณ','ยา');
  // metabolic
  const sbp=num(e.sbp),dbp=num(e.dbp),fbs=num(e.fbs);
  if((sbp&&sbp>=140)||(dbp&&dbp>=90))add('doctor','ความดันโลหิตสูง','ความดัน '+(sbp??'–')+'/'+(dbp??'–')+' มม.ปรอท สูงกว่า 140/90 ตั้งแต่ 140/90 ขึ้นไปจัดเป็นความดันโลหิตสูง วัดซ้ำหลังนั่งพัก หากยังสูงควรพบแพทย์ ถ้าเกิน 180/120 ร่วมกับเจ็บหน้าอก ปวดศีรษะรุนแรง หรือแขนขาอ่อนแรง ให้โทร 1669','เมตาบอลิก');
  if(fbs&&fbs>=126)add('doctor','น้ำตาลในเลือดสูง','น้ำตาลขณะอดอาหาร '+fbs+' มก./ดล. ตั้งแต่ 126 ขึ้นไปอยู่ในเกณฑ์เบาหวาน ต้องตรวจยืนยันซ้ำ ควรพบแพทย์','เมตาบอลิก');
  else if(fbs&&fbs>=100)add('self','น้ำตาลเริ่มสูง (ภาวะก่อนเบาหวาน)','น้ำตาลขณะอดอาหาร '+fbs+' มก./ดล. อยู่ในช่วงภาวะเสี่ยง (100–125) คุมอาหาร คุมน้ำหนัก และออกกำลังกายแบบแอโรบิกให้ได้ 150 นาที/สัปดาห์','เมตาบอลิก');
  if(b!=null&&(b>=30||(b>=25&&(c.includes('dm')||c.includes('ht')||c.includes('fatty')))))add('doctor','ปรึกษาแพทย์เรื่องโปรแกรมลดน้ำหนัก','BMI '+fmt(b)+' ร่วมกับปัจจัยเสี่ยงอื่น (เกณฑ์ที่แอปใช้เตือน) ผู้ป่วยสะเก็ดเงินที่อ้วนระดับ 2 มีโอกาสผื่นรุนแรงมากกว่า ถามแพทย์เรื่องคลินิกโภชนาการหรือการรักษาเพื่อลดน้ำหนัก ซึ่งอาจช่วยทั้งผิวและโรคร่วม','น้ำหนัก');
  if(waist!=null&&waist>=waistLimit()&&fbs==null&&!(c.includes('dm')))add('self','ตรวจน้ำตาลและไขมันในเลือด','รอบเอว '+fmt(waist,0)+' ซม. เกินเกณฑ์ ('+waistLimit()+' ซม.) ผู้ป่วยสะเก็ดเงินพบกลุ่มอาการเมตาบอลิก เช่น อ้วนลงพุง น้ำตาลสูง ไขมันผิดปกติ ได้บ่อย จึงควรได้รับการตรวจคัดกรอง ขอแพทย์ตรวจเลือดในการนัดครั้งหน้า','เมตาบอลิก');
  if(b!=null&&b>=23){const t5=w*0.95,t10=w*0.9;add('self','ลดน้ำหนักให้อยู่ในเกณฑ์','BMI '+fmt(b)+' ('+bmiCat(b)+') การศึกษาที่ รพ.ชลบุรีพบว่าผู้ป่วยที่อ้วนมีผื่นรุนแรงมากกว่า และแพทย์ผิวหนังแนะนำให้คุมน้ำหนัก เป้าหมายแรกของแอป: '+fmt(t5)+' กก. (ลด 5%) แล้วต่อไป '+fmt(t10)+' กก. (ลด 10%) ลองลดอาหารทอด กะทิ น้ำหวาน และกินผักให้มากขึ้น','น้ำหนัก')}
  // lifestyle
  const ex=exRecent()?exWeek().aer:num(e.exercise);if(ex!=null&&ex<150)add('self','ขยับร่างกายให้ถึง 150 นาที/สัปดาห์','สัปดาห์นี้ '+fmt(ex,0)+' นาที เริ่มจากเดินเร็ววันละ 20–30 นาที ปั่นจักรยาน หรือว่ายน้ำ หากปวดข้อให้เลือกกิจกรรมที่ลงน้ำหนักน้อย','วิถีชีวิต');
  const al=num(e.alcohol);if(al!=null&&al>0&&!tx.includes('mtx'))add('self','ลดหรืองดแอลกอฮอล์','สัปดาห์นี้ดื่ม '+fmt(al,0)+' ดริงก์ แพทย์ผิวหนังแนะนำให้หลีกเลี่ยงแอลกอฮอล์ เพราะเป็นปัจจัยกระตุ้นให้สะเก็ดเงินกำเริบ ลองกำหนดวันงดดื่มในแต่ละสัปดาห์','วิถีชีวิต');
  if(e.smoke)add('self','เลิกบุหรี่ช่วยผิวและหัวใจ','การสูบบุหรี่เป็นปัจจัยกระตุ้นให้สะเก็ดเงินกำเริบ โทรสายด่วนเลิกบุหรี่ 1600 (ใช้ได้ทุกสิทธิ) หรือปรึกษาแพทย์','วิถีชีวิต');
  const sl=num(e.sleep);if(sl!=null&&sl<7)add('self','นอนให้พอ','นอนเฉลี่ย '+fmt(sl)+' ชั่วโมง ผู้ใหญ่ควรนอน 7–9 ชั่วโมงต่อคืน และการนอนพักผ่อนไม่เพียงพอเป็นปัจจัยกระตุ้นให้สะเก็ดเงินกำเริบ','วิถีชีวิต');
  if(num(e.stress)>=7)add('self','ความเครียดสูง','แพทย์ผิวหนังระบุว่าความเครียดเป็นปัจจัยกระตุ้นสำคัญที่สุดอย่างหนึ่ง กำลังใจจากตัวเองและคนรอบข้างสำคัญมาก ลองหาวิธีผ่อนคลาย หรือคุยกับผู้เชี่ยวชาญ (แอปเตือนเมื่อคะแนน 7 ขึ้นไป) หากเครียดมากปรึกษาแพทย์ หรือโทร 1323','ใจ');
  {const DW=dWeek();if(DW.n>=3&&DW.goals.length){const g=DW.goals[0];add('self','อาหาร: '+g.t,g.d+' (7 วันล่าสุด คะแนนอาหารเฉลี่ย '+fmt(DW.avg)+'/10)','อาหาร')}else if(DW.n>=3&&DW.avg>=8)add('good','กินดีต่อเนื่อง','คะแนนอาหารเฉลี่ย '+fmt(DW.avg)+'/10 ใน 7 วันล่าสุด ช่วยทั้งน้ำหนักและผิว','อาหาร')}
  // positive
  const fw=num(first.weight);if(L.length>1&&fw&&w&&w<=fw*0.95)add('good','ทำได้ดีมาก!','น้ำหนักลดลง '+fmt((fw-w)/fw*100)+'% ตั้งแต่เริ่มบันทึก ('+fmt(fw)+' → '+fmt(w)+' กก.) ทำต่อไปนะ','น้ำหนัก');
  const fb=num(first.bsa);if(L.length>1&&fb&&bsa!=null&&bsa<=fb*0.5)add('good','ผื่นดีขึ้นครึ่งหนึ่งแล้ว','พื้นที่ผื่นลดลงจาก '+fmt(fb,0)+'% เป็น '+fmt(bsa,0)+'% ตั้งแต่เริ่มบันทึก','ผิวหนัง');
  const days=(Date.now()-new Date(e.date+'T00:00:00'))/864e5;if(days>14)add('self','ถึงเวลาบันทึกแล้ว','บันทึกล่าสุดเมื่อ '+Math.floor(days)+' วันก่อน การบันทึกสม่ำเสมอช่วยให้เห็นแนวโน้มได้ชัดขึ้น','เตือน');
  const rank={urgent:0,doctor:1,self:2,good:3};return out.sort((a,b)=>rank[a.lv]-rank[b.lv]);
}
const LVICON={urgent:'alert',doctor:'steth',self:'leaf',good:'star'};
const LVNAME={urgent:'เร่งด่วน',doctor:'ควรพบแพทย์',self:'ดูแลตัวเอง',good:'ข่าวดี'};

/* ---- references: approved Thai sources (news: Dailynews, Thansettakij, PPTV, Bangkok Biz News, Thai PBS; DMS, Institute of Dermatology, Ramathibodi, Dermatological Society; Region 3 Med & PH Journal). 'app' marks a number or method the app chose itself; 'ai' marks Claude's photo estimate. ---- */
const REF={
 th_cpg:['แนวทางการรักษาโรคสะเก็ดเงิน สมาคมแพทย์ผิวหนังแห่งประเทศไทย 2554','https://www.rama.mahidol.ac.th/ramalaser/sites/default/files/public/pdf/elective/CPG-Psoriasis_2011.pdf'],
 th_expert:['Expert opinion on Psoriasis Management, 2020 and Beyond (วารสารโรคผิวหนัง สมาคมแพทย์ผิวหนังฯ)','https://he02.tci-thaijo.org/index.php/TJD/article/view/253367'],
 dn_pso:['เดลินิวส์ 2564: ป่วยสะเก็ดเงินแล้ว ต้องทำอย่างไร? (แพทย์ผู้เชี่ยวชาญ สมาคมแพทย์ผิวหนังฯ)','https://www.dailynews.co.th/articles/541615/'],
 dn_care:['เดลินิวส์ 2569: สรุปครบ! สะเก็ดเงิน โรคไม่ติดต่อแต่รักษาไม่ขาด (การดูแลตนเอง)','https://www.dailynews.co.th/news/5676306/'],
 tpbs_pso:['Thai PBS 2566: วันสะเก็ดเงินโลก (ข้อมูลรามาธิบดีและสถาบันโรคผิวหนัง)','https://www.thaipbs.or.th/news/content/333132'],
 dms_pso:['กรมการแพทย์ 2568: วันสะเก็ดเงินโลก สะเก็ดเงินกับโรคร่วม','https://www.dms.go.th/Content/Select_Landding_page?contentId=59079'],
 rama_pso:['@Rama รามาธิบดี 2556: สะเก็ดเงิน... โรคผิวหนังเรื้อรัง ต้องไร้โรครุม','https://www.rama.mahidol.ac.th/atrama/issue011/backstage'],
 r3_obese:['วารสารวิชาการแพทย์และสาธารณสุข เขตสุขภาพที่ 3 (2568): ภาวะอ้วนกับความรุนแรงของผื่นสะเก็ดเงิน รพ.ชลบุรี','https://thaidj.org/index.php/smj/article/view/16942'],
 r3_mtx:['วารสารวิชาการแพทย์และสาธารณสุข เขตสุขภาพที่ 3 (2567): ปัจจัยเสี่ยงพังผืดในตับในผู้ใช้ยาเมโธเทรกเซท รพ.สวรรค์ประชารักษ์','https://thaidj.org/index.php/smj/article/view/15044'],
 rama_obese:['รามาธิบดี: อ้วนลงพุง (BMI รอบเอว และพลังงานที่ควรได้รับ)','https://www.rama.mahidol.ac.th/rama_hospital/th/services/knowledge/06232020-1638'],
 tpbs_obese:['Thai PBS 2568: รู้ได้อย่างไรเป็นโรคอ้วน (เกณฑ์ BMI และรอบเอว)','https://www.thaipbs.or.th/news/content/349824'],
 pptv_bp:['PPTV 2569: ค่าความดันโลหิตปกติเท่าไร (ตามสมาคมความดันโลหิตสูงแห่งประเทศไทย)','https://www.pptvhd36.com/health/care/8042'],
 rama_dm:['รามา แชนแนล: โรคเบาหวาน ภัยเงียบใกล้ตัว (เกณฑ์น้ำตาลในเลือด)','https://www.rama.mahidol.ac.th/ramachannel/article/%E0%B9%82%E0%B8%A3%E0%B8%84%E0%B9%80%E0%B8%9A%E0%B8%B2%E0%B8%AB%E0%B8%A7%E0%B8%B2%E0%B8%99-%E0%B8%A0%E0%B8%B1%E0%B8%A2%E0%B9%80%E0%B8%87%E0%B8%B5%E0%B8%A2%E0%B8%9A%E0%B9%83%E0%B8%81%E0%B8%A5%E0%B9%89/'],
 rama_phq:['รามาธิบดี: แบบทดสอบภาวะซึมเศร้า PHQ-9','https://www.rama.mahidol.ac.th/depression_risk'],
 pptv_9q:['PPTV 2565: กรมสุขภาพจิตให้ประเมิน 9 ข้อ โรคซึมเศร้า','https://www.pptvhd36.com/news/%E0%B8%AA%E0%B8%B8%E0%B8%82%E0%B8%A0%E0%B8%B2%E0%B8%9E/164604'],
 pptv_sleep:['PPTV 2564: อายุเท่าไหร่ควรนอนหลับวันละกี่ชั่วโมง','https://www.pptvhd36.com/news/%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B9%80%E0%B8%94%E0%B9%87%E0%B8%99%E0%B8%A3%E0%B9%89%E0%B8%AD%E0%B8%99/77741'],
 ts_1600:['ฐานเศรษฐกิจ 2567: สปสช. ชวนใช้สายด่วนเลิกบุหรี่ 1600','https://www.thansettakij.com/news/general-news/597490'],
 pptv_muscle:['PPTV 2569: กล้ามเนื้อคือเงินออมสุขภาพ (ฝึกอย่างน้อย 2 ครั้ง/สัปดาห์)','https://www.pptvhd36.com/health/care/8068'],
 pptv_food:['PPTV 2566: 5 ประเภทอาหารเสี่ยงมะเร็ง (อาหารแปรรูป)','https://www.pptvhd36.com/health/food/4563'],
};
const REFMAP=[
 [/^ไปโรงพยาบาลทันที/,['dn_pso','tpbs_pso','th_cpg']],
 [/^ควรพบแพทย์ภายใน 1–2 วัน/,['dn_pso','tpbs_pso','app']],
 [/^ดูแลใจ/,['dms_pso','pptv_9q','rama_phq']],
 [/^ผื่นกินพื้นที่มาก/,['dn_pso','tpbs_pso','th_cpg','th_expert']],
 [/^ผื่นกำเริบ/,['dn_pso','app']],
 [/^คันมาก/,['dn_care','app']],
 [/^ตรวจคัดกรองข้อ/,['rama_pso','dn_pso','th_expert']],
 [/^ใช้ยาไม่ครบ/,['dn_care','dn_pso']],
 [/^ผู้ใช้ยาเมโทเทรกเซต|^มีเครื่องดื่มแอลกอฮอล์|แอลกอฮอล์ทั้งสัปดาห์/,['dn_pso','r3_mtx']],
 [/^ลดหรืองดแอลกอฮอล์/,['dn_pso','dn_care']],
 [/^ความดันโลหิตสูง/,['pptv_bp','dn_pso']],
 [/^น้ำตาลในเลือดสูง|^น้ำตาลเริ่มสูง/,['rama_dm','dn_pso']],
 [/^ปรึกษาแพทย์เรื่องโปรแกรมลดน้ำหนัก/,['r3_obese','tpbs_obese','app']],
 [/^ตรวจน้ำตาลและไขมัน/,['rama_pso','tpbs_pso','th_expert']],
 [/^ลดน้ำหนักให้อยู่ในเกณฑ์/,['r3_obese','dn_pso','tpbs_obese','app']],
 [/^ทำได้ดีมาก!/,['dn_pso']],
 [/^ออกกำลังกายช่วยคุมน้ำหนัก|^ถึงเป้าขั้นต่ำ/,['dn_pso','rama_obese']],
 [/^ขยับร่างกาย|^เริ่มจากวันละ|^ยังไม่พอ|^ออกกำลังกายเพียงพอ/,['dn_pso','tpbs_obese','rama_dm']],
 [/^เสริมกล้ามเนื้อ/,['pptv_muscle']],
 [/^เลิกบุหรี่/,['dn_pso','ts_1600']],
 [/^นอนให้พอ/,['pptv_sleep','dn_pso']],
 [/^ความเครียดสูง/,['dn_pso','rama_pso','app']],
 [/^มีอาการข้อ/,['rama_pso','dn_pso','app']],
 [/^ดูแลผิวหลังออกกำลังกาย/,['dn_care']],
 [/^น้ำหนักน้อยกว่าเกณฑ์|^น้ำหนักและรอบเอวอยู่ในเกณฑ์/,['rama_obese','tpbs_obese']],
 [/^ปรับ(มื้อ|ของว่าง)/,['ai']],
 [/กินเกินเป้า|ไม่เกินเป้าพลังงาน/,['rama_obese','app']],
 [/หวาน/,['dn_pso','app']],
 [/ของทอด|อาหารมัน/,['dn_pso','app']],
 [/แปรรูป/,['pptv_food','dn_pso','app']],
 [/ปลา/,['dn_pso','app']],
 [/ข้าวกล้อง|ธัญพืช/,['dn_pso','app']],
 [/^ผักผลไม้/,['dn_pso','app']],
 [/^วันนี้กินดีมาก|^กินดีต่อเนื่อง|^ทำได้ดีทุกเป้าหมาย/,['dn_pso']],
];
function refsFor(t){for(const[re,k]of REFMAP)if(re.test(t||''))return k;return[]}
const refA=k=>`<a href="${REF[k][1]}" target="_blank" rel="noopener">${esc(REF[k][0])}</a>`;
function refLine(keys){
  if(!keys||!keys.length)return'';
  const parts=keys.map(k=>k==='app'?'<span>ตัวเลขเกณฑ์หรือวิธีคิดบางส่วนแอปตั้งเอง ไม่มีแหล่งอ้างอิง</span>':k==='ai'?'<span>คำแนะนำนี้มาจากการประเมินรูปโดย Claude</span>':REF[k]?refA(k):'').filter(Boolean);
  return `<p class="refs">อ้างอิง: ${parts.join(' · ')}</p>`;
}
const refList=keys=>`<ol class="srcs">${keys.filter(k=>REF[k]).map(k=>`<li>${refA(k)}</li>`).join('')}</ol>`;
const advHTML=a=>`<article class="adv ${a.lv}"><span class="badge">${ic(LVICON[a.lv])}</span><div><h3>${esc(a.t)}</h3><p><span class="tag">${esc(LVNAME[a.lv])} · ${esc(a.tag)}</span>${esc(a.d)}</p>${refLine(a.r||refsFor(a.t))}${a.lv==='urgent'?'<p style="margin-top:10px"><a class="btn sm" style="background:var(--red);color:#fff" href="tel:1669">โทร 1669</a></p>':''}</div></article>`;

/* ---- header ---- */
function daysSince(L){const e=L[L.length-1];return e?(Date.now()-new Date(e.date+'T00:00:00'))/864e5:Infinity}
function weekStrip(){
  const L=sorted(),done=daysSince(L)<7,n=done?7:6,cells=L.slice(-n);
  while(cells.length<n)cells.unshift(null);
  const parts=cells.map((e,i)=>{
    if(!e)return `<li><span class="d empty" aria-hidden="true"><small>&nbsp;<br>&nbsp;</small><b>–</b></span></li>`;
    const d=new Date(e.date+'T00:00:00'),dd=d.toLocaleDateString('th-TH',{day:'numeric'}),mm=d.toLocaleDateString('th-TH',{month:'short'});
    const v=num(e.bsa),last=i===cells.length-1;
    return `<li><button class="d${last?' last':''}" data-edit="${esc(e.id)}" aria-label="${esc(thDate(e.date))} พื้นที่ผื่น ${v==null?'ไม่ได้บันทึก':fmt(v,0)+'%'} แตะเพื่อแก้ไข"><small>${esc(dd)}<br>${esc(mm)}</small><b>${v==null?'–':fmt(v,0)+'%'}</b></button></li>`});
  if(!done)parts.push(`<li><button class="d todo" data-go="log" aria-label="บันทึกสัปดาห์นี้"><small>บันทึก<br>ใหม่</small><b>+</b></button></li>`);
  return `<ul class="week">${parts.join('')}</ul><p class="wkcap">พื้นที่ผื่น (% ของผิว) จากบันทึกแต่ละสัปดาห์</p>`;
}
function header(){
  const p=S.profile,nick=p?.nick?'คุณ'+esc(p.nick):'',L=sorted();
  const dateStr=new Date().toLocaleDateString('th-TH',{weekday:'long',day:'numeric',month:'short'});
  const prof=`<button class="round" data-go="profile" aria-label="ข้อมูลของฉัน">${ic('user')}</button>`;
  const back=`<button class="round" data-go="home" aria-label="กลับหน้าหลัก">${ic('back')}</button>`;
  const T={
    home:[dateStr,nick?'สวัสดี '+nick:'สัปดาห์นี้',''],
    log:['ใช้เวลาประมาณ 2 นาที',editId?'แก้ไขบันทึก':'บันทึกประจำสัปดาห์','กรอกเท่าที่ทราบ ช่องที่ว่างไว้จะไม่ถูกนำไปคำนวณ'],
    advice:['เรียงจากเรื่องที่สำคัญที่สุด','คำแนะนำสำหรับคุณ','คำนวณจากบันทึกล่าสุดและข้อมูลส่วนตัว'],
    history:[L.length?'ทั้งหมด '+L.length+' ครั้ง':'ยังไม่มีบันทึก','ประวัติการบันทึก',''],
    obesity:['BMI และรอบเอว · เกณฑ์คนเอเชีย','ตรวจภาวะอ้วน',''],
    exercise:['คำนวณจากค่า MET · เป้า 150 นาที/สัปดาห์','บันทึกออกกำลังกาย','กรอกกิจกรรม เวลา และช่วงพัก แอปจะคำนวณพลังงานที่เผาผลาญและบอกว่าพอหรือยัง'],
    diet:['ถ่ายรูปอาหาร · Claude ช่วยประเมิน','บันทึกอาหาร',''],
    profile:p?['บัญชีของคุณ','ข้อมูลของฉัน','']:['ยินดีต้อนรับสู่','บันทึกสะเก็ดเงิน','ติดตามผิว น้ำหนัก และสุขภาพ เพื่อคุยกับแพทย์ได้ง่ายขึ้น'],
  }[view];
  $('#hd').innerHTML=`<div class="wrap"><div class="top"><div><span class="eyebrow">${T[0]}</span><h1>${T[1]}</h1></div>${view==='obesity'||view==='exercise'||view==='diet'?back:p&&view!=='profile'?prof:''}</div>${T[2]?`<p class="sub">${T[2]}</p>`:''}${view==='home'&&L.length?weekStrip():''}${view==='diet'?dStrip():''}</div>`;
}

/* ---- home ---- */
function vHome(){
  const L=sorted();
  if(!L.length)return `<div class="card empty"><h2>เริ่มบันทึกครั้งแรก</h2><p class="note">บันทึกสัปดาห์ละครั้ง ใช้เวลาประมาณ 2 นาที แล้วแอปจะเริ่มแสดงแนวโน้มและคำแนะนำ</p><button class="btn block" data-go="log">${ic('doc')}บันทึกตอนนี้</button></div><nav class="links" aria-label="ทางลัด" style="margin-top:16px">${DTILE()}${EXTILE()}${OBTILE}</nav>`;
  const e=L[L.length-1],w=num(lastWith(L,'weight')?.weight),b=bmi(w),wa=num(lastWith(L,'waist')?.waist),A=advice(),done=daysSince(L)<7;
  const scaleBtns=[0,1,2,3,4].map(i=>`<button class="c c${i}" data-red="${i}" aria-label="ความแดง ${i} ${SEV[i]}">${i}</button>`).join('');
  return `<div class="stack">
  <section class="hero" aria-labelledby="hq">
    <div class="sec-h" style="margin:0"><h2 id="hq">ผิวสัปดาห์นี้เป็นอย่างไร</h2>${done?`<button class="btn ghost" data-edit="${esc(e.id)}">แก้ไขล่าสุด</button>`:''}</div>
    <p class="note">${done?'บันทึกสัปดาห์นี้แล้วเมื่อ '+esc(thDate(e.date))+' แตะระดับเพื่อเพิ่มบันทึกใหม่':'แตะระดับความแดงของผื่น แล้วกรอกต่ออีกประมาณ 2 นาที'}</p>
    <div role="group" aria-label="ความแดงของผื่น 0 ถึง 4" class="stack" style="gap:8px"><div class="scale">${scaleBtns}</div><div class="scale-l" aria-hidden="true"><span>ไม่มี</span><span>มากที่สุด</span></div></div>
  </section>
  <section class="tiles" aria-label="ค่าล่าสุด">
    <div class="tile"><span class="ic">${ic('skin')}</span><div><b>${fmt(num(e.bsa),0)}<small>%</small></b><span>พื้นที่ผื่น</span></div></div>
    <div class="tile"><span class="ic">${ic('itch')}</span><div><b>${fmt(num(e.itch),0)}<small>/10</small></b><span>คัน · ปวด ${fmt(num(e.pain),0)}/10</span></div></div>
    <div class="tile"><span class="ic">${ic('scale')}</span><div><b>${fmt(w)} <small>กก.</small></b><span>BMI ${fmt(b)}${b!=null?' · '+esc(bmiCat(b)):''}</span></div></div>
    <div class="tile"><span class="ic">${ic('tape')}</span><div><b>${fmt(wa,0)} <small>ซม.</small></b><span>รอบเอว${wa==null?'':wa>=waistLimit()?' · เกินเกณฑ์ '+waistLimit():' · อยู่ในเกณฑ์'}</span></div></div>
  </section>
  <div class="sec-h"><h2>สิ่งที่ควรทำต่อ</h2>${A.length>3?`<button class="btn ghost" data-go="advice">ทั้งหมด ${A.length}</button>`:''}</div>
  ${A.slice(0,3).map(advHTML).join('')}
  <div class="sec-h"><h2>ผื่นกับน้ำหนัก</h2></div>
  <div class="card"><div class="fig" id="fig" role="img" aria-label="กราฟพื้นที่ผื่นและน้ำหนักตามเวลา"><svg id="chart"></svg></div>
  <div class="legend"><span><i style="border-color:var(--brand)"></i>พื้นที่ผื่น (% ของผิว)</span><span><i style="border-color:var(--series2);border-top-style:dashed"></i>น้ำหนัก (กก.)</span></div></div>
  <nav class="links" aria-label="ทางลัด">
    ${OBTILE}
    ${DTILE()}
    ${EXTILE()}<button class="link" data-go="summary"><span class="ic">${ic('doc')}</span><span><strong>สรุปสำหรับแพทย์</strong><br><span>คัดลอกส่งทาง LINE</span></span></button>
    <button class="link" data-go="history"><span class="ic">${ic('clock')}</span><span><strong>ประวัติ</strong><br><span>แก้ไขหรือลบบันทึก</span></span></button>
  </nav>
  </div>`;
}

function drawChart(){
  const s=$('#chart');if(!s)return;const L=sorted().filter(e=>num(e.bsa)!=null||num(e.weight)!=null);
  const W=s.clientWidth,H=s.clientHeight;if(!W)return;
  if(L.length<2){s.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle" fill="var(--mute)" font-size="15">บันทึกอย่างน้อย 2 ครั้งเพื่อดูกราฟแนวโน้ม</text>`;return}
  const small=W<520,m={l:small?36:48,r:small?36:52,t:16,b:30},iw=W-m.l-m.r,ih=H-m.t-m.b;
  const ts=L.map(e=>new Date(e.date+'T00:00:00').getTime()),t0=ts[0],t1=ts[ts.length-1]||t0+1,X=t=>m.l+(t1===t0?iw/2:(t-t0)/(t1-t0)*iw);
  const bs=L.map(e=>num(e.bsa)).filter(v=>v!=null),bmax=Math.max(5,Math.ceil(Math.max(...bs,0)/5)*5);
  const ws=L.map(e=>num(e.weight)).filter(v=>v!=null),wmin=ws.length?Math.floor(Math.min(...ws)-2):0,wmax=ws.length?Math.ceil(Math.max(...ws)+2):1;
  const YB=v=>m.t+ih-(v/bmax)*ih,YW=v=>m.t+ih-((v-wmin)/(wmax-wmin||1))*ih;
  const line=(k,Y)=>L.map((e,i)=>[X(ts[i]),num(e[k])]).filter(p=>p[1]!=null).map(p=>[p[0],Y(p[1])]);
  const path=pts=>pts.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join('');
  const pb=line('bsa',YB),pw=line('weight',YW);let g='';
  for(let i=0;i<=4;i++){const y=m.t+ih*i/4;g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y}" y2="${y}" stroke="var(--line)"/>`;
    g+=`<text x="${m.l-6}" y="${y+4}" text-anchor="end" font-size="12" fill="var(--brand)">${Math.round(bmax*(1-i/4))}%</text>`;
    if(ws.length)g+=`<text x="${W-m.r+6}" y="${y+4}" font-size="12" fill="var(--series2)">${Math.round(wmax-(wmax-wmin)*i/4)}</text>`}
  const lab=[0,L.length-1].concat(small?[]:[Math.floor((L.length-1)/2)]);
  [...new Set(lab)].forEach(i=>g+=`<text x="${X(ts[i])}" y="${H-8}" text-anchor="middle" font-size="12" fill="var(--mute)">${esc(thDate(L[i].date))}</text>`);
  const dots=(pts,c)=>pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--card)" stroke="${c}" stroke-width="2"/>`).join('');
  s.innerHTML=g+`<path d="${path(pb)}" fill="none" stroke="var(--brand)" stroke-width="3" stroke-linejoin="round"/><path d="${path(pw)}" fill="none" stroke="var(--series2)" stroke-width="2.5" stroke-dasharray="7 5" stroke-linejoin="round"/>`+dots(pb,'var(--brand)')+dots(pw,'var(--series2)');
}
const chartRO=new ResizeObserver(drawChart);

/* ---- form helpers ---- */
const opts=(n,list,v,inline)=>`<div class="opts${inline?' inline':''}">${list.map(([k,t])=>`<label class="opt"><input type="radio" name="${n}" value="${esc(k)}"${String(v??'')===String(k)?' checked':''}><span>${esc(t)}</span></label>`).join('')}</div>`;
const rscale=(n,lab,v)=>`<fieldset class="rscale"><legend>${lab}</legend><div class="scale">${[0,1,2,3,4].map(i=>`<label><input type="radio" name="${n}" value="${i}"${Number(v??0)===i?' checked':''}><span class="c c${i}" aria-label="${i} ${SEV[i]}">${i}</span></label>`).join('')}</div><div class="scale-l" aria-hidden="true"><span>ไม่มี</span><span>มากที่สุด</span></div></fieldset>`;
const rng=(n,lab,v,hint)=>`<label for="f-${n}">${lab}: <output id="o-${n}">${v??0}</output>/10${hint?`<small>${hint}</small>`:''}<input type="range" min="0" max="10" name="${n}" id="f-${n}" value="${v??0}"></label>`;
const nm=(n,lab,v,hint,step='any')=>`<label for="f-${n}">${lab}${hint?`<small>${hint}</small>`:''}<input type="number" inputmode="decimal" step="${step}" min="0" name="${n}" id="f-${n}" value="${esc(v??'')}"></label>`;
const ck=(n,lab,on)=>`<label class="chk"><input type="checkbox" name="${n}"${on?' checked':''}><span>${lab}</span></label>`;
const chip=(n,lab,on)=>`<label class="chip"><input type="checkbox" name="${n}"${on?' checked':''}><span>${esc(lab)}</span></label>`;
const lg=(icon,t)=>`<legend><span class="ic">${ic(icon)}</span>${t}</legend>`;

function vLog(){
  const L=sorted(),e=editId?S.entries.find(x=>x.id===editId)||{}:{...(preset||{})},lw=lastWith(L,'weight');
  return `<form id="logf" novalidate>
  <div class="fcard"><label for="f-date" style="margin:0">วันที่<input type="date" name="date" id="f-date" value="${esc(e.date||today())}" max="${today()}"></label></div>
  <fieldset class="fcard">${lg('skin','ผิวหนัง')}
   ${rscale('red','ความแดง',e.red)}${rscale('thick','ความหนา',e.thick)}${rscale('scale','ขุย/สะเก็ด',e.scale)}
   ${nm('bsa','พื้นที่ผื่น (จำนวนฝ่ามือ)',e.bsa,'ฝ่ามือรวมนิ้วของคุณ 1 ฝ่ามือ ≈ 1% ของผิวทั้งตัว (ค่าประมาณที่แอปใช้ ไม่มีแหล่งในรายการอ้างอิง) ลองนับว่าผื่นทั้งหมดรวมกันได้กี่ฝ่ามือ','0.5')}
   ${rng('itch','อาการคัน',e.itch)}${rng('pain','อาการปวด/แสบผิว',e.pain)}${rng('qol','ผลกระทบต่อชีวิตประจำวัน',e.qol,'เช่น การทำงาน การนอน ความมั่นใจ การเข้าสังคม')}
   <p class="sub-h">สิ่งที่อาจกระตุ้นในสัปดาห์นี้</p><div class="chips">${TRIG.map(([k,t])=>chip('tr_'+k,t,(e.trig||[]).includes(k))).join('')}</div>
   <p class="sub-h">อาการที่ต้องระวัง</p>
   <div class="warnbox">${ck('wide','ผื่นแดงลามเกือบทั่วตัว',e.wide)}${ck('pus','มีตุ่มหนองขึ้นใหม่',e.pus)}${ck('fever','มีไข้ หนาวสั่น',e.fever)}</div>
   <p class="hint">มีไข้ร่วมกับผื่นแดงทั่วตัวหรือตุ่มหนอง ให้ไปโรงพยาบาลหรือโทร 1669 ทันที</p>
  </fieldset>
  <fieldset class="fcard">${lg('joint','ข้อ')}${opts('joint',[['none','ไม่ปวดข้อ'],['pain','ปวดข้อเล็กน้อย'],['stiff','ปวดข้อ และข้อติดตอนเช้าเกิน 30 นาที'],['swell','ข้อบวม หรือนิ้วบวมทั้งนิ้ว']],e.joint||'none')}</fieldset>
  <fieldset class="fcard">${lg('heart','น้ำหนักและสุขภาพ')}
   <div class="row2">${nm('weight','น้ำหนัก (กก.)',e.weight,lw&&!editId?'ครั้งก่อน '+fmt(num(lw.weight))+' กก.':'')}${nm('waist','รอบเอว (ซม.)',e.waist,'วัดผ่านสะดือ')}</div>
   <div class="row2">${nm('sbp','ความดันตัวบน',e.sbp,'ไม่บังคับ',1)}${nm('dbp','ความดันตัวล่าง',e.dbp,'ไม่บังคับ',1)}</div>
   ${nm('fbs','น้ำตาลขณะอดอาหาร (มก./ดล.)',e.fbs,'ไม่บังคับ',1)}
  </fieldset>
  <fieldset class="fcard">${lg('run','วิถีชีวิต (สัปดาห์นี้)')}
   <div class="row2">${nm('exercise','ออกกำลังกาย (นาที/สัปดาห์)',e.exercise??(!editId&&exRecent()?exWeek().aer:null),exRecent()?'เติมจากบันทึกออกกำลังกาย 7 วันล่าสุด · เป้าหมาย 150 นาที':'เป้าหมาย 150 นาที',5)}${nm('sleep','นอนเฉลี่ย (ชม./คืน)',e.sleep,'','0.5')}</div>
   ${nm('alcohol','แอลกอฮอล์ (ดริงก์/สัปดาห์)',e.alcohol,'เบียร์ 1 กระป๋อง หรือเหล้า 1 เป๊ก ≈ 1 ดริงก์',1)}
   ${ck('smoke','สูบบุหรี่หรือบุหรี่ไฟฟ้า',e.smoke)}${rng('stress','ความเครียด',e.stress)}
   <p class="sub-h">การใช้ยาตามแพทย์สั่ง</p>${opts('meds',[['all','ใช้ครบทุกครั้ง'],['some','ลืมหรือขาดบางครั้ง'],['none','ไม่ได้ใช้เลย'],['na','ไม่มียาที่ต้องใช้']],e.meds||'all')}
  </fieldset>
  <fieldset class="fcard">${lg('mind','ใจ (2 สัปดาห์ที่ผ่านมา)')}
   ${ck('q2a','รู้สึกหดหู่ เศร้า หรือท้อแท้สิ้นหวัง',e.q2a)}${ck('q2b','รู้สึกเบื่อ ทำอะไรก็ไม่เพลิดเพลิน',e.q2b)}
   <div class="safety">หากมีความคิดอยากทำร้ายตัวเอง โทร <a href="tel:1323">1323</a> (สายด่วนสุขภาพจิต ฟรี 24 ชม.) หรือ <a href="tel:1669">1669</a> ทันที</div>
  </fieldset>
  <div class="fcard"><label for="f-note" style="margin:0">บันทึกเพิ่มเติม<textarea name="note" id="f-note" maxlength="2000">${esc(e.note||'')}</textarea></label></div>
  <button class="btn block" type="submit">บันทึก</button>${editId?'<button class="btn ghost block" type="button" id="cancelEdit">ยกเลิก</button>':''}<span id="status" role="status"></span>
  </form>`;
}
function readLog(f){
  const d=new FormData(f),g=k=>{const v=d.get(k);return v===''||v==null?null:v};
  const o={id:editId||('e'+Date.now().toString(36)),date:g('date')||today()};
  ['bsa','weight','waist','sbp','dbp','fbs','exercise','sleep','alcohol','red','thick','scale','itch','pain','qol','stress'].forEach(k=>o[k]=num(g(k)));
  if(o.bsa!=null)o.bsa=Math.min(o.bsa,100);
  ['joint','meds','note'].forEach(k=>o[k]=g(k)||'');
  ['wide','pus','fever','smoke','q2a','q2b'].forEach(k=>o[k]=d.get(k)==='on');
  o.trig=TRIG.map(t=>t[0]).filter(k=>d.get('tr_'+k)==='on');return o;
}

/* ---- doctor summary: unchanged text ---- */
function summary(){
  const L=sorted(),p=S.profile||{};if(!L.length)return'ยังไม่มีข้อมูล';
  const e=L[L.length-1],f=L[0],w=num(lastWith(L,'weight')?.weight),b=bmi(w),a=age();
  const r=[];r.push('สรุปสำหรับแพทย์ — บันทึกสะเก็ดเงิน');r.push('ผู้ป่วย: '+(p.nick||'-')+' · '+(p.sex==='m'?'ชาย':p.sex==='f'?'หญิง':'-')+' · อายุ '+(a??'-')+' ปี · ส่วนสูง '+(p.height||'-')+' ซม.');
  r.push('โรคร่วม: '+(CONDS.filter(c=>(p.conds||[]).includes(c[0])).map(c=>c[1]).join(', ')||'ไม่ระบุ'));
  r.push('การรักษาปัจจุบัน: '+(TX.filter(c=>(p.tx||[]).includes(c[0])).map(c=>c[1]).join(', ')||'ไม่ระบุ'));
  r.push('ช่วงข้อมูล: '+thDate(f.date)+' ถึง '+thDate(e.date)+' ('+L.length+' ครั้ง)');r.push('');
  r.push('ล่าสุด ('+thDate(e.date)+')');
  r.push('- พื้นที่ผื่น (ประเมินเอง): '+fmt(num(e.bsa),0)+'% (ครั้งแรก '+fmt(num(f.bsa),0)+'%) · แดง/หนา/ขุย '+[e.red,e.thick,e.scale].map(v=>v??'-').join('/')+' จาก 4');
  r.push('- คัน '+(e.itch??'-')+'/10 · ปวด '+(e.pain??'-')+'/10 · ผลกระทบชีวิต '+(e.qol??'-')+'/10');
  r.push('- น้ำหนัก '+fmt(w)+' กก. (ครั้งแรก '+fmt(num(f.weight))+') · BMI '+fmt(b)+' · รอบเอว '+fmt(num(lastWith(L,'waist')?.waist),0)+' ซม.');
  if(e.sbp||e.fbs)r.push('- ความดัน '+(e.sbp??'-')+'/'+(e.dbp??'-')+' · FBS '+(e.fbs??'-'));
  r.push('- ข้อ: '+({none:'ไม่ปวด',pain:'ปวดเล็กน้อย',stiff:'ปวด+ข้อติดเช้า >30 นาที',swell:'ข้อ/นิ้วบวม'}[e.joint]||'-')+' · การใช้ยา: '+({all:'ครบ',some:'ขาดบางครั้ง',none:'ไม่ได้ใช้',na:'ไม่มียา'}[e.meds]||'-'));
  r.push('- คัดกรองซึมเศร้า 2Q: '+(e.q2a||e.q2b?'บวก':'ลบ')+' · สูบบุหรี่: '+(e.smoke?'ใช่':'ไม่')+' · แอลกอฮอล์ '+(e.alcohol??'-')+' ดริงก์/สัปดาห์');
  {const W=exWeek();if(W.list.length)r.push('- ออกกำลังกาย 7 วันล่าสุด: แอโรบิก '+fmt(W.aer,0)+' นาที (เทียบระดับปานกลาง) · เสริมกล้ามเนื้อ '+W.str+' วัน · เผาผลาญเพิ่มราว '+fmt(W.kcal,0)+' kcal')}
  {const DW=dWeek();if(DW.n)r.push('- อาหาร 7 วันล่าสุด (ประเมินจากรูป): คะแนนเฉลี่ย '+fmt(DW.avg)+'/10 จาก '+DW.n+' วัน · ผักผลไม้ครบ 5 ส่วน '+DW.vfDays+' วัน · ทอด/มัน '+DW.fat+' มื้อ · หวาน '+DW.sug+' ครั้ง · แอลกอฮอล์ '+DW.alc+' ครั้ง')}
  const tr=TRIG.filter(t=>(e.trig||[]).includes(t[0])).map(t=>t[1]);if(tr.length)r.push('- สิ่งกระตุ้น: '+tr.join(', '));
  if(e.note)r.push('- หมายเหตุผู้ป่วย: '+e.note);
  const A=advice().filter(x=>x.lv==='urgent'||x.lv==='doctor');if(A.length){r.push('');r.push('ประเด็นที่ควรคุยกับแพทย์:');A.forEach(x=>r.push('• '+x.t))}
  r.push('');r.push('* ข้อมูลประเมินโดยผู้ป่วยเอง ไม่ใช่ PASI/DLQI ทางการ');return r.join('\n');
}
function vAdvice(){
  const A=advice(),groups=['urgent','doctor','self','good'].map(lv=>[lv,A.filter(a=>a.lv===lv)]).filter(g=>g[1].length);
  return `<div class="stack">${groups.map(([lv,list])=>`<h2 class="sec-h" style="font-size:19px">${LVNAME[lv]}</h2>${list.map(advHTML).join('')}`).join('')}
  <section id="sumsec" class="card stack" style="margin-top:12px;gap:12px" aria-labelledby="sumh">
   <div style="display:flex;gap:12px;align-items:center"><span class="badge" style="width:40px;height:40px;border-radius:20px;background:var(--soft);color:var(--brand);display:flex;align-items:center;justify-content:center;flex:none">${ic('doc')}</span><div><h2 id="sumh">สรุปสำหรับแพทย์</h2><p class="note">คัดลอกไปแสดงแพทย์ หรือส่งทาง LINE ก่อนวันนัด</p></div></div>
   <textarea readonly id="sum" aria-labelledby="sumh">${esc(summary())}</textarea>
   <div class="btnrow"><button class="btn" id="copySum">คัดลอกสรุป</button><span id="status" role="status"></span></div>
  </section>
  <details class="card"><summary>แหล่งอ้างอิงทั้งหมดของแอป</summary><p class="note">ทุกคำแนะนำมีลิงก์ไปยังแหล่งข้อมูลไทยที่เชื่อถือได้ใต้ข้อความ (สื่อข่าวหลัก หน่วยงานรัฐ โรงพยาบาลรามาธิบดี และวารสารวิชาการแพทย์) ตัวเลขหรือวิธีคิดที่แอปตั้งเองจะเขียนกำกับไว้</p>${refList(Object.keys(REF))}</details></div>`;
}
function vHistory(){
  const L=sorted().reverse();if(!L.length)return `<div class="card empty"><p>ยังไม่มีบันทึก</p><button class="btn" data-go="log">บันทึกครั้งแรก</button></div>`;
  const kv=(t,v)=>`<div><dt>${t}</dt><dd>${v}</dd></div>`;
  return `<div class="stack"><span id="status" role="status"></span>${L.map(e=>`<article class="card hcard">
   <div class="row"><h3>${esc(thDate(e.date))}</h3><div class="btnrow"><button class="btn ghost" data-edit="${esc(e.id)}">แก้ไข</button><button class="btn warn${delArm===e.id?' armed':''}" data-del="${esc(e.id)}">${delArm===e.id?'ยืนยันลบ':'ลบ'}</button></div></div>
   <dl class="kv">${kv('ผื่น',fmt(num(e.bsa),0)+'%')}${kv('คัน',fmt(num(e.itch),0)+'/10')}${kv('น้ำหนัก',fmt(num(e.weight)))}${kv('รอบเอว',fmt(num(e.waist),0))}${kv('BMI',fmt(bmi(num(e.weight))))}</dl>
   ${e.note?`<p class="note">${esc(e.note)}</p>`:''}</article>`).join('')}</div>`;
}
function acctCard(){
  return `<section class="card stack" style="margin-top:20px;gap:12px"><h2>บัญชี</h2><div class="acct"><span>เข้าสู่ระบบด้วย <b>${esc(user?.email||'')}</b></span><button type="button" class="btn ghost" id="logout">${ic('out')}ออกจากระบบ</button></div></section>`;
}
function vProfile(){
  const p=S.profile||{},first=!S.profile;
  return `${first?'<div class="card" style="margin-bottom:16px"><p style="margin:0">สำหรับผู้ป่วยสะเก็ดเงินอายุ 18 ปีขึ้นไป กรอกข้อมูลพื้นฐานเพื่อให้คำแนะนำเหมาะกับคุณ ใช้เวลาไม่ถึง 1 นาที</p></div>':''}
  <form id="proff" novalidate>
  <fieldset class="fcard">${lg('user','ข้อมูลพื้นฐาน')}
   <label for="f-nick">ชื่อเล่น (ไม่บังคับ)<input type="text" name="nick" id="f-nick" maxlength="30" value="${esc(p.nick||'')}"></label>
   <p class="sub-h" style="margin-bottom:2px">เพศ</p><p class="hint" style="margin:0 0 8px">ใช้กำหนดเกณฑ์รอบเอว</p>${opts('sex',[['f','หญิง'],['m','ชาย']],p.sex,true)}
   <div class="row2">${nm('birthYear','ปีเกิด (พ.ศ.)',p.birthYear,'',1)}${nm('height','ส่วนสูง (ซม.)',p.height,'',1)}</div>
  </fieldset>
  <fieldset class="fcard">${lg('heart','โรคประจำตัว')}<div class="chips">${CONDS.map(([k,t])=>chip('c_'+k,t,(p.conds||[]).includes(k))).join('')}</div></fieldset>
  <fieldset class="fcard">${lg('pill','การรักษาสะเก็ดเงินที่ใช้อยู่')}<div class="chips">${TX.map(([k,t])=>chip('t_'+k,t,(p.tx||[]).includes(k))).join('')}</div></fieldset>
  <fieldset class="fcard">${lg('shield','ความยินยอม')}${ck('consent','ฉันยินยอมให้แอปเก็บข้อมูลสุขภาพของฉันเพื่อใช้แสดงผลและให้คำแนะนำแก่ฉัน ข้อมูลเก็บในพื้นที่ส่วนตัวของบัญชีฉัน ผู้ใช้อื่นมองไม่เห็น และฉันลบได้ทุกเมื่อ',p.consent)}<p class="perr" id="perr" role="alert"></p></fieldset>
  <button class="btn block" type="submit">${first?'เริ่มใช้งาน':'บันทึกข้อมูล'}</button><span id="status" role="status"></span></form>
  ${first?'':`<section class="card stack" style="margin-top:20px;gap:12px"><h2>ข้อมูลของฉัน</h2><p class="note">คัดลอกข้อมูลทั้งหมดเพื่อเก็บสำรอง หรือลบข้อมูลทั้งหมดออกจากแอป</p><div class="btnrow"><button class="btn ghost" id="copyAll">คัดลอกข้อมูลทั้งหมด (JSON)</button><button class="btn warn${delArm==='all'?' armed':''}" id="wipe">${delArm==='all'?'ยืนยัน: ลบทั้งหมด':'ลบข้อมูลทั้งหมด'}</button></div></section>`}
  <section class="card stack" style="margin-top:20px;gap:12px"><h2>นำเข้าข้อมูล</h2><p class="note">ย้ายข้อมูลจากแอปเดิมใน Claude: ในแอปเดิมกด "คัดลอกข้อมูลทั้งหมด (JSON)" ที่หน้า "ฉัน" แล้ววางที่นี่ บันทึกที่มีอยู่แล้วจะไม่ถูกเขียนทับ</p>
   <label for="f-import" style="margin:0">ข้อมูล JSON<textarea id="f-import" spellcheck="false" style="min-height:90px;font-family:ui-monospace,monospace;font-size:14px"></textarea></label>
   <div class="btnrow"><button type="button" class="btn sm" id="doImport">นำเข้า</button></div><p class="dmsg${importMsg&&importMsg.err?' err':''}" role="status">${esc(importMsg?importMsg.t:'')}</p></section>
  ${acctCard()}`;
}

/* ---- obesity check (BMI + waist, Asian cut-offs); advice comes from the app's rules above ---- */
const OBTILE=`<button class="link wide" data-go="obesity"><span class="ic">${ic('tape')}</span><span><strong>ตรวจภาวะอ้วน</strong><br><span>BMI · รอบเอว · เกณฑ์คนเอเชีย</span></span></button>`;
const OBRANGE={'น้ำหนักน้อย':'BMI ต่ำกว่า 18.5','ปกติ':'BMI 18.5–22.9','น้ำหนักเกิน':'BMI 23.0–24.9','อ้วนระดับ 1':'BMI 25.0–29.9','อ้วนระดับ 2':'BMI 30 ขึ้นไป'};
function thisWeek(){const L=sorted();return daysSince(L)<7?L[L.length-1]:null}
function vObesity(){
  const L=sorted(),p=S.profile||{},lw=lastWith(L,'weight'),lc=lastWith(L,'waist'),tw=thisWeek();
  return `<form id="obf" novalidate>
  <section class="card obres" id="obres" aria-live="polite"></section>
  <fieldset class="fcard">${lg('tape','ข้อมูลสำหรับคำนวณ')}
   <p class="sub-h" style="margin-bottom:2px">เพศ</p><p class="hint" style="margin:0 0 8px">ใช้กำหนดเกณฑ์รอบเอว</p>${opts('sex',[['f','หญิง'],['m','ชาย']],p.sex,true)}
   ${nm('height','ส่วนสูง (ซม.)',p.height,'',1)}
   <div class="row2">${nm('weight','น้ำหนัก (กก.)',lw?.weight,lw?'ครั้งก่อน '+fmt(num(lw.weight))+' กก. · '+esc(thDate(lw.date)):'ชั่งตอนเช้า ก่อนกินอาหาร')}${nm('waist','รอบเอว (ซม.)',lc?.waist,'วัดผ่านสะดือ ขณะยืนและหายใจออก')}</div>
  </fieldset>
  <div class="obrange" id="obrange" hidden></div>
  <div class="sec-h"><h2>สิ่งที่ควรทำต่อ</h2></div>
  <div class="stack" id="obadv"></div>
  <p class="note">${tw?'จะอัปเดตน้ำหนักและรอบเอวในบันทึกวันที่ '+esc(thDate(tw.date)):'จะสร้างบันทึกใหม่ของวันนี้ เพิ่มข้อมูลผิวได้ภายหลังจากหน้าหลัก'}</p>
  <button class="btn block" type="submit">${tw?'อัปเดตบันทึกสัปดาห์นี้':'บันทึกผล'}</button><span id="status" role="status"></span>
  <p class="note">BMI ปกติ 18.5–22.9 น้ำหนักเกิน 23–24.9 อ้วน 25 ขึ้นไป · รอบเอว ชายไม่เกิน 90 ซม. หญิงไม่เกิน 80 ซม. · รอบเอวไม่ควรเกินส่วนสูงหาร 2</p>
  <details class="card"><summary>แหล่งอ้างอิง</summary>${refList(['rama_obese','tpbs_obese','r3_obese','rama_pso','dn_pso','th_expert'])}</details>
  </form>`;
}
function obDraft(){
  const f=$('#obf');if(!f)return null;const d=new FormData(f);
  const r=(k,a,b)=>{const n=num(d.get(k));return n!=null&&n>=a&&n<=b?n:null};
  return {sex:d.get('sex')||'',height:r('height',120,220),weight:r('weight',25,300),waist:r('waist',40,200)};
}
function obUpdate(){
  const o=obDraft();if(!o)return;
  const b=o.weight!=null&&o.height!=null?Math.round(o.weight/((o.height/100)**2)*10)/10:null,cat=bmiCat(b);
  const pos=v=>Math.max(0,Math.min(100,(v-15)/20*100));
  const segs=[3.5,4.5,2,5,5].map((s,i)=>`<i style="flex:${s};opacity:${(.2+i*.2).toFixed(1)}"></i>`).join('');
  const lim=o.sex==='m'?90:o.sex==='f'?80:null,hi=o.waist!=null&&lim!=null&&o.waist>=lim;
  let w;
  if(o.waist==null)w=`<div class="row"><b>รอบเอว</b><span class="flag">ยังไม่ได้กรอก</span></div>`;
  else if(lim==null)w=`<div class="row"><b>รอบเอว ${fmt(o.waist,0)} ซม.</b><span class="flag">เลือกเพศเพื่อดูเกณฑ์</span></div>`;
  else w=`<div class="row"><b>รอบเอว ${fmt(o.waist,0)} ซม.</b><span class="flag${hi?' hi':''}">${hi?'เกินเกณฑ์ · อ้วนลงพุง':'อยู่ในเกณฑ์'}</span></div>
   <div class="meter" aria-hidden="true"><i class="${hi?'hi':''}" style="width:${Math.max(2,Math.min(100,(o.waist-60)/70*100))}%"></i><u style="left:calc(${(lim-60)/70*100}% - 1px)"></u></div>
   <p class="note">${o.sex==='m'?'ชาย':'หญิง'}ควรน้อยกว่า ${lim} ซม.${o.height!=null?' · ไม่ควรเกินส่วนสูง÷2 = '+fmt(o.height/2,0)+' ซม.':''}</p>`;
  $('#obres').innerHTML=`<div class="obnum"><b>${b==null?'–':fmt(b,1)}<small>BMI</small></b><div><strong>${b==null?'กรอกน้ำหนักและส่วนสูง':esc(cat)}</strong><span>${b==null?'เกณฑ์สำหรับคนเอเชีย':OBRANGE[cat]+' · เกณฑ์คนเอเชีย'}</span></div></div>
   <div class="obbar" role="img" aria-label="${b==null?'แถบระดับ BMI':'BMI '+fmt(b,1)+' อยู่ในกลุ่ม'+esc(cat)}"><span class="obpin" style="left:${b==null?0:pos(b)}%;${b==null?'opacity:0':''}"></span><div class="bar">${segs}</div><div class="obticks">${[18.5,23,25,30].map(v=>`<span style="left:${pos(v)}%">${v}</span>`).join('')}</div></div>
   <div class="obw">${w}</div>`;
  const rg=$('#obrange');
  if(o.height!=null){const m2=(o.height/100)**2;rg.hidden=false;rg.innerHTML=`<span>น้ำหนักที่เหมาะกับส่วนสูงนี้</span><b>${fmt(18.5*m2)}–${fmt(22.9*m2)} กก.</b>`}else rg.hidden=true;
  // preview the app's own advice rules as if this check were saved
  const keep=S,tw=thisWeek();
  const entry={...(tw||{id:'draft',date:today()}),weight:o.weight??(tw?tw.weight:null),waist:o.waist??(tw?tw.waist:null)};
  S={...keep,profile:{...(keep.profile||{}),sex:o.sex||keep.profile?.sex||'',height:o.height!=null?String(o.height):(keep.profile?.height||'')},entries:tw?keep.entries.map(x=>x.id===tw.id?entry:x):[...keep.entries,entry]};
  let A=[];try{A=advice().filter(a=>a.tag==='น้ำหนัก'||a.tag==='เมตาบอลิก')}finally{S=keep}
  if(!A.length&&b!=null){
    if(cat==='น้ำหนักน้อย')A=[{lv:'doctor',t:'น้ำหนักน้อยกว่าเกณฑ์',d:'ปรึกษาแพทย์หรือนักโภชนาการ เพื่อหาสาเหตุและวางแผนอาหารให้พอกับร่างกาย',tag:'น้ำหนัก'}];
    else if(cat==='ปกติ'&&!hi)A=[{lv:'good',t:'น้ำหนักและรอบเอวอยู่ในเกณฑ์',d:'รักษาไว้ ชั่งน้ำหนักและวัดรอบเอวสัปดาห์ละครั้ง',tag:'น้ำหนัก'}];
  }
  $('#obadv').innerHTML=A.length?A.map(advHTML).join(''):`<p class="note">${b==null?'กรอกน้ำหนักและส่วนสูงเพื่อดูคำแนะนำ':'ไม่มีคำแนะนำเพิ่มเติมเรื่องน้ำหนัก ดูคำแนะนำทั้งหมดในแท็บคำแนะนำ'}</p>`;
}

/* ---- exercise tracker: net kcal = (MET−1) × kg × hours (Compendium of Physical Activities); weekly aim 150 min (Thai sources):
   150 min moderate aerobic (vigorous counts double) + muscle strengthening on 2 days. Energy target uses Ramathibodi's body weight x 30 kcal + exercise. ---- */
const EXT=[
 ['cardio','คาร์ดิโอ','เดินเร็ว วิ่ง ปั่นจักรยาน ว่ายน้ำ เต้นแอโรบิก',[2.8,4.5,8],1],
 ['strength','เสริมสร้างกล้ามเนื้อ','ยกน้ำหนัก บอดี้เวท ยางยืด',[3,5,6],0],
 ['flex','ยืดเหยียด','โยคะ ไทชิ พิลาทิส ยืดกล้ามเนื้อ',[2.3,3,4],0],
 ['sport','กีฬา','แบดมินตัน ฟุตบอล เทนนิส บาสเกตบอล',[4,6,8],1],
 ['daily','กิจกรรมในชีวิตประจำวัน','ทำงานบ้าน ทำสวน ขึ้นบันได',[2.5,3.5,4.5],1],
];
const EXI=[['0','เบา','หายใจปกติ ยังร้องเพลงได้'],['1','ปานกลาง','หายใจเร็วขึ้น พูดเป็นประโยคได้ แต่ร้องเพลงไม่ได้'],['2','หนัก','หอบ พูดได้ทีละไม่กี่คำ']];
const exType=k=>EXT.find(t=>t[0]===k);
function exWeight(){return num(lastWith(sorted(),'weight')?.weight)}
function exCalc(s){
  const t=exType(s.type),i=Number(s.int);if(!t||!(i>=0&&i<=2)||!s.total)return null;
  const rest=s.brk==='y'?(s.bn||0)*(s.bm||0):0,act=Math.max(0,s.total-rest),met=t[3][i];
  return{rest,act,met,kcal:s.kg?Math.round((met-1)*s.kg*act/60):null,aer:t[4]?act*[0,1,2][i]:0};
}
const dayGap=(iso,refIso)=>Math.round((new Date(refIso+'T00:00:00')-new Date(iso+'T00:00:00'))/864e5);
function exWeek(extra){
  const ref=today(),L=[...(S.exlog||[]),...(extra?[extra]:[])].filter(x=>{const g=dayGap(x.date,ref);return g>=0&&g<7});
  return{list:L,aer:L.reduce((a,x)=>a+(x.aer||0),0),kcal:L.reduce((a,x)=>a+(x.kcal||0),0),str:new Set(L.filter(x=>x.type==='strength').map(x=>x.date)).size};
}
function exRecent(){return exWeek().list.length>0}
function exDayKcal(date,extra){return[...(S.exlog||[]),...(extra?[extra]:[])].filter(x=>x.date===date).reduce((a,x)=>a+(x.kcal||0),0)}
/* daily food energy target incl. exercise; the food calculation should read energy(exDayKcal(date),kg) */
function energy(exK,kg){
  // Ramathibodi: energy need (kcal/day) = body weight (kg) x 30 to keep weight steady; extra intake is offset by activity
  if(!kg)return null;const h=num(S.profile?.height),base=Math.round(kg*30/10)*10,tot=base+(exK||0),lose=!!h&&kg/((h/100)**2)>=23;
  return{base,ex:exK||0,tot,lose,target:tot};
}
function EXTILE(){const W=exWeek();return `<button class="link wide" data-go="exercise"><span class="ic">${ic('run')}</span><span><strong>บันทึกออกกำลังกาย</strong><br><span>${W.list.length?'7 วันล่าสุด '+fmt(W.aer,0)+'/150 นาที · เผาผลาญ '+fmt(W.kcal,0)+' kcal':'คำนวณแคลอรี่ และดูว่าออกกำลังกายพอหรือยัง'}</span></span></button>`}
function vExercise(){
  const kg=exWeight(),L=exWeek().list.sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0);
  const kv=(t,v)=>`<div><dt>${t}</dt><dd>${v}</dd></div>`;
  const ro=(n,list,v)=>`<div class="opts">${list.map(([k,t,d])=>`<label class="opt"><input type="radio" name="${n}" value="${esc(k)}"${k===v?' checked':''}><span><strong class="ot">${esc(t)}<small>${esc(d)}</small></strong></span></label>`).join('')}</div>`;
  return `<form id="exf" novalidate>
  <section class="card obres" id="exres" aria-live="polite"></section>
  <fieldset class="fcard">${lg('run','ออกกำลังกายครั้งนี้')}
   <label for="f-exdate">วันที่<input type="date" name="date" id="f-exdate" value="${today()}" max="${today()}"></label>
   <p class="sub-h">ประเภทกิจกรรม</p>${ro('type',EXT,'cardio')}
   <p class="sub-h" style="margin-bottom:2px">ความหนัก</p><p class="hint" style="margin:0 0 8px">ลองพูดระหว่างออกกำลังกาย แล้วเลือกข้อที่ตรงที่สุด</p>${ro('int',EXI,'1')}
   ${nm('total','ระยะเวลาทั้งหมด (นาที)',null,'นับตั้งแต่เริ่มจนจบ รวมช่วงพักด้วย',1)}
   <p class="sub-h">พักระหว่างออกกำลังกายไหม</p>${opts('brk',[['n','ทำต่อเนื่อง ไม่พัก'],['y','พักเป็นช่วง ๆ']],'n',true)}
   <div class="row2" id="exbrk" hidden>${nm('bn','พักกี่ครั้ง',null,'',1)}${nm('bm','พักครั้งละกี่นาที',null,'',1)}</div>
   ${nm('kg','น้ำหนักตัว (กก.)',kg,kg?'จากบันทึกล่าสุด แก้ได้ถ้าเปลี่ยนไป':'ใช้คำนวณพลังงานที่เผาผลาญ','0.1')}
   <div class="safety">หากเจ็บแน่นหน้าอก หายใจไม่ทัน หรือเวียนศีรษะ ให้หยุดทันที และโทร <a href="tel:1669">1669</a></div>
  </fieldset>
  <div class="obrange" id="exen" hidden></div>
  <div class="sec-h"><h2>ออกกำลังกายพอหรือยัง</h2></div>
  <div class="stack" id="exadv"></div>
  <button class="btn block" type="submit">บันทึกการออกกำลังกาย</button><span id="status" role="status"></span>
  </form>
  <div class="sec-h" style="margin-top:24px"><h2>7 วันล่าสุด</h2></div>
  ${L.length?`<div class="stack">${L.map(x=>{const t=exType(x.type);return `<article class="card hcard"><div class="row"><h3>${esc(thDate(x.date))} · ${esc(t?t[1]:'')}</h3><button type="button" class="btn warn${delArm===x.id?' armed':''}" data-exdel="${esc(x.id)}">${delArm===x.id?'ยืนยันลบ':'ลบ'}</button></div><dl class="kv">${kv('ความหนัก',esc(EXI[x.int]?.[1]||'–'))}${kv('ออกแรงจริง',fmt(x.act,0)+' นาที')}${kv('พัก',x.brk==='y'&&x.bn?fmt(x.bn,0)+' × '+fmt(x.bm,0)+' นาที':'ไม่พัก')}${kv('เผาผลาญ',x.kcal==null?'–':fmt(x.kcal,0)+' kcal')}</dl></article>`}).join('')}</div>`:'<p class="note">ยังไม่มีบันทึกใน 7 วันล่าสุด</p>'}
  <p class="note" style="margin-top:16px">พลังงานที่เผาผลาญเป็นค่าประมาณจากค่า MET ของกิจกรรมและน้ำหนักตัว และระดับความหนักใช้วิธีลองพูดระหว่างออกกำลังกาย ทั้งสองอย่างเป็นวิธีที่แอปใช้เอง ไม่มีแหล่งอ้างอิงในรายการ เป้าหมาย: แอโรบิกอย่างน้อย 150 นาที/สัปดาห์ และเสริมกล้ามเนื้ออย่างน้อย 2 ครั้ง/สัปดาห์ (แอปนับระดับหนักเป็น 2 เท่า และไม่นับระดับเบา ซึ่งเป็นเกณฑ์ของแอป)</p>
  <details class="card" style="margin-top:12px"><summary>แหล่งอ้างอิง</summary>${refList(['dn_pso','tpbs_obese','pptv_muscle','rama_obese','rama_pso','dn_care'])}</details>`;
}
function exDraft(){
  const f=$('#exf');if(!f)return null;const d=new FormData(f),r=(k,a,b)=>{const n=num(d.get(k));return n!=null&&n>=a&&n<=b?n:null};
  const s={date:d.get('date')||today(),type:d.get('type'),int:d.get('int'),total:r('total',1,600),brk:d.get('brk'),bn:r('bn',0,50),bm:r('bm',0,120),kg:r('kg',25,300)};
  const c=exCalc(s);return c?{...s,...c}:{...s,act:null};
}
function exUpdate(){
  const s=exDraft();if(!s)return;
  $('#exbrk').hidden=s.brk!=='y';
  const ok=s.act!=null&&s.act>0,W=exWeek(ok?s:null),t=exType(s.type);
  let top;
  if(s.total==null)top=`<div class="obnum"><b>–<small>kcal</small></b><div><strong>กรอกระยะเวลา</strong><span>เพื่อคำนวณพลังงานที่เผาผลาญ</span></div></div>`;
  else if(!ok)top=`<div class="obnum"><b>–<small>kcal</small></b><div><strong>เวลาพักมากกว่าเวลาทั้งหมด</strong><span>ตรวจจำนวนครั้งและนาทีที่พักอีกครั้ง</span></div></div>`;
  else top=`<div class="obnum"><b>${s.kcal==null?'–':fmt(s.kcal,0)}<small>kcal</small></b><div><strong>${s.kcal==null?'กรอกน้ำหนักตัวเพื่อคำนวณ':'เผาผลาญเพิ่มครั้งนี้'}</strong><span>ออกแรงจริง ${fmt(s.act,0)} นาที${s.rest?' · พัก '+fmt(s.rest,0)+' นาที':''} · ${esc(t[1])} ${esc(EXI[s.int][1])}</span></div></div>`;
  $('#exres').innerHTML=top+`<div class="obw"><div class="row"><b>แอโรบิก 7 วัน ${fmt(W.aer,0)} นาที</b><span class="flag${W.aer>=150?'':' hi'}">${W.aer>=150?'ถึงเป้า 150 แล้ว':'อีก '+fmt(150-W.aer,0)+' นาที'}</span></div>
   <div class="meter" aria-hidden="true"><i style="width:${Math.max(2,Math.min(100,W.aer/300*100))}%"></i><u style="left:calc(50% - 1px)"></u></div>
   <div class="mlab" aria-hidden="true"><span>0</span><span>150</span><span>300 นาที</span></div>
   <p class="note">ระดับหนักนับเป็น 2 เท่า ระดับเบาไม่นับ · เสริมกล้ามเนื้อ ${W.str}/2 วัน · เผาผลาญรวม ${fmt(W.kcal,0)} kcal</p></div>`;
  const kg=s.kg??exWeight(),E=energy(exDayKcal(s.date,ok?s:null),kg),en=$('#exen');en.hidden=false;
  en.innerHTML=E?`<span>พลังงานจากอาหารที่ควรได้รับ${s.date===today()?'วันนี้':' '+esc(thDate(s.date))}<small>น้ำหนัก × 30 = ${fmt(E.base,0)} + ออกกำลังกาย ${fmt(E.ex,0)} kcal${E.lose?' · ถ้าต้องการลดน้ำหนัก ให้กินน้อยกว่านี้และออกกำลังกายเพิ่ม':''}</small></span><b>${fmt(E.target,0)} kcal</b>`:`<span>กรอกน้ำหนักตัว เพื่อดูพลังงานจากอาหารที่ควรได้รับต่อวัน</span>`;
  const A=[],add=(lv,ti,d,tag)=>A.push({lv,t:ti,d,tag}),Ls=sorted(),le=Ls[Ls.length-1],p=S.profile||{},b=bmi(kg);
  const joint=(le&&(le.joint==='stiff'||le.joint==='swell'))||(p.conds||[]).includes('psa');
  if(!W.list.length)add('self','เริ่มจากวันละ 10 นาที','ยังไม่มีบันทึกใน 7 วันนี้ เดินเร็ว 10 นาทีหลังอาหารก็นับได้ ทุกนาทีมีประโยชน์ แล้วค่อย ๆ เพิ่มจนได้ 150 นาที/สัปดาห์','วิถีชีวิต');
  else if(W.aer<150)add('self','ยังไม่พอ: อีก '+fmt(150-W.aer,0)+' นาทีจะถึงเป้า','แพทย์ผิวหนังแนะนำให้ออกกำลังกายแบบแอโรบิกสม่ำเสมออย่างน้อย 150 นาที/สัปดาห์ เช่น เดินเร็ววันละ 30 นาที 5 วัน','วิถีชีวิต');
  else if(b!=null&&b>=23&&W.aer<300)add('good','ถึงเป้าขั้นต่ำแล้ว','ทำได้ '+fmt(W.aer,0)+' นาทีใน 7 วัน เพื่อช่วยลดน้ำหนัก (BMI '+fmt(b)+') ทำต่อเนื่องร่วมกับลดปริมาณการกิน ถ้ากินเกินเป้าวันไหน ให้ออกกำลังกายเพิ่ม','วิถีชีวิต');
  else add('good','ออกกำลังกายเพียงพอแล้ว','ทำได้ '+fmt(W.aer,0)+' นาทีใน 7 วัน ถึงเป้า 150 นาที/สัปดาห์แล้ว ทำต่อเนื่องแบบนี้นะ','วิถีชีวิต');
  if(W.list.length&&W.str<2)add('self','เสริมกล้ามเนื้อ 2 วัน/สัปดาห์','ฝึกเสริมกล้ามเนื้ออย่างน้อย 2 ครั้ง/สัปดาห์ เช่น บอดี้เวท ยางยืด หรือยกน้ำหนัก 7 วันนี้ทำแล้ว '+W.str+' วัน','วิถีชีวิต');
  if(b!=null&&b>=23&&W.kcal>0)add('self','ออกกำลังกายช่วยคุมน้ำหนัก ซึ่งมีผลต่อผื่น','7 วันนี้เผาผลาญเพิ่มประมาณ '+fmt(W.kcal,0)+' kcal แพทย์ผิวหนังแนะนำให้ออกกำลังกายเพื่อคุมน้ำหนัก ทำควบคู่กับลดปริมาณการกินจะเห็นผลชัดกว่า','น้ำหนัก');
  if(joint)add('self','มีอาการข้อ: เลือกกิจกรรมแรงกระแทกต่ำ','ข้ออักเสบสะเก็ดเงินต้องรักษาเร็ว แจ้งแพทย์ถึงอาการ ระหว่างนี้เลือกกิจกรรมที่ไม่ทำให้ปวดข้อมากขึ้น เช่น ว่ายน้ำหรือปั่นจักรยาน (เป็นคำแนะนำทั่วไปของแอป) และปรึกษาแพทย์หรือนักกายภาพบำบัด','ข้อ');
  add('self','ดูแลผิวหลังออกกำลังกาย','อาบน้ำหลังออกกำลังกาย หลีกเลี่ยงน้ำอุ่นจัดซึ่งทำให้ผิวแห้ง แล้วทาครีมหรือโลชั่นให้ความชุ่มชื้น (แนะนำวันละ 2–3 ครั้ง)','ผิวหนัง');
  const rank={urgent:0,doctor:1,self:2,good:3};$('#exadv').innerHTML=A.sort((x,y)=>rank[x.lv]-rank[y.lv]).map(advHTML).join('');
}

/* ---- diet tracker: each meal photo (or a typed description) is sent to the backend, which asks Claude.
   Claude returns per-meal estimates; the day score, energy balance and weekly goals are computed here so the rules stay visible.
   Guidance follows the psoriasis diet recommendations (weight loss when overweight, Mediterranean-style eating, less alcohol). ---- */
const MEALS=[['b','มื้อเช้า','breakfast'],['l','มื้อกลางวัน','lunch'],['d','มื้อเย็น','dinner'],['s','ของว่าง','snack']];
let dday=null,dpend=null;
const dLab=s=>s>=8?'ดีมาก':s>=6?'ดี':s>=4?'พอใช้':'ควรปรับ';
const dLog=()=>Array.isArray(S.dlog)?S.dlog:[];
const isoD=d=>{d=new Date(d);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)};
const mealName=k=>(MEALS.find(m=>m[0]===k)||['','มื้อนี้'])[1];
function dDay(date){
  const M=dLog().filter(x=>x.date===date);if(!M.length)return null;
  const sum=k=>M.reduce((a,x)=>a+(Number(x[k])||0),0),cnt=k=>M.filter(x=>x[k]).length;
  const w=x=>Math.max(50,x.kcal||0),base=M.reduce((a,x)=>a+x.score*w(x),0)/M.reduce((a,x)=>a+w(x),0);
  const mains=new Set(M.filter(x=>x.meal!=='s').map(x=>x.meal)).size;
  const D={M,kcal:sum('kcal'),base,mains,vf:sum('veg')+sum('fruit'),fat:cnt('fatty'),sug:cnt('sugary'),alc:cnt('alcohol'),fish:cnt('fish'),proc:cnt('processed'),whole:cnt('whole'),E:energy(exDayKcal(date),exWeight()),adj:[]};
  if(mains>=2){
    if(D.E&&D.kcal>D.E.target*1.1)D.adj.push(['เกินเป้าพลังงาน',-1]);
    if(D.vf<3)D.adj.push(['ผักผลไม้น้อย',-1]);else if(D.vf>=5)D.adj.push(['ผักผลไม้ครบ',0.5]);
  }
  if(D.sug>=2)D.adj.push(['หวานหลายครั้ง',-1]);
  if(D.fat>=2)D.adj.push(['ทอด/มันหลายมื้อ',-1]);
  if(D.alc)D.adj.push(['แอลกอฮอล์',-1]);
  D.score=Math.round(Math.max(0,Math.min(10,base+D.adj.reduce((a,x)=>a+x[1],0)))*10)/10;
  return D;
}
function dWeek(){
  const ref=today(),dates=[];for(let i=6;i>=0;i--){const d=new Date(ref+'T00:00:00');d.setDate(d.getDate()-i);dates.push(isoD(d))}
  const Ds=dates.map(d=>dDay(d)).filter(Boolean),n=Ds.length,tot=k=>Ds.reduce((a,D)=>a+D[k],0),p=S.profile||{};
  const W={dates,n,avg:n?Math.round(Ds.reduce((a,D)=>a+D.score,0)/n*10)/10:null,vfDays:Ds.filter(D=>D.vf>=5).length,fat:tot('fat'),sug:tot('sug'),alc:tot('alc'),fish:tot('fish'),proc:tot('proc'),whole:tot('whole'),over:Ds.filter(D=>D.mains>=2&&D.E&&D.kcal>D.E.target*1.1).length,goals:[]};
  const G=W.goals,g=(t,d,have,want,limit,u)=>G.push({t,d,have,want,limit,u});
  if(!n)return W;
  if(W.alc)g('งดแอลกอฮอล์ทั้งสัปดาห์','แพทย์ผิวหนังแนะนำให้หลีกเลี่ยงแอลกอฮอล์ เพราะเป็นปัจจัยกระตุ้นให้สะเก็ดเงินกำเริบ'+((p.tx||[]).includes('mtx')?' ผู้ใช้ยาเมโทเทรกเซตควรแจ้งแพทย์เรื่องการดื่มด้วย':''),W.alc,0,true);
  if(bmi(exWeight())>=23&&W.over>=2)g('กินไม่เกินเป้าพลังงาน','7 วันนี้เกินเป้า '+W.over+' วัน ลดข้าวหรือเส้นลงครึ่งทัพพี เลี่ยงเครื่องดื่มหวาน และเติมผักแทน ผู้ป่วยที่อ้วนมักมีผื่นรุนแรงกว่า',W.over,1,true,'วัน');
  if(W.sug>=3)g('ของหวานและน้ำหวาน ไม่เกิน 2 ครั้ง/สัปดาห์','แพทย์ผิวหนังแนะนำให้หลีกเลี่ยงน้ำตาลสูง ขนมหวาน และน้ำอัดลม เปลี่ยนชานม กาแฟเย็น เป็นน้ำเปล่า ชาไม่หวาน หรือผลไม้ไม่หวานจัด (จำนวนครั้งเป็นเกณฑ์ของแอป)',W.sug,2,true);
  if(W.fat>=4)g('ของทอดและแกงกะทิ ไม่เกิน 3 มื้อ/สัปดาห์','แพทย์ผิวหนังแนะนำให้หลีกเลี่ยงอาหารทอด กะทิ และเนื้อสัตว์ติดมัน เลือกต้ม นึ่ง ย่าง ยำ แทนทอด และแกงส้มหรือแกงป่าแทนแกงกะทิ (จำนวนมื้อเป็นเกณฑ์ของแอป)',W.fat,3,true);
  if(W.proc>=3)g('อาหารแปรรูป ไม่เกิน 1 ครั้ง/สัปดาห์','เนื้อสัตว์แปรรูป เช่น ไส้กรอก เบคอน แหนม ลูกชิ้น กุนเชียง มีสารที่เพิ่มความเสี่ยงมะเร็ง ควรจำกัดให้น้อย เปลี่ยนเป็นไข่ เต้าหู้ อกไก่ หรือปลา (จำนวนครั้งเป็นเกณฑ์ของแอป)',W.proc,1,true);
  if(n>=3&&W.vfDays<5)g('ผักผลไม้ 5 ส่วน/วัน ให้ได้ 5 วัน','แพทย์ผิวหนังแนะนำผักและผลไม้ที่ไม่หวานจัด ซึ่งเป็นอาหารต้านการอักเสบ เติมผักให้ได้ครึ่งจานทุกมื้อ (5 ส่วน/วัน และ 5 วัน/สัปดาห์เป็นเกณฑ์ของแอป)',W.vfDays,5);
  if(n>=3&&W.fish<2)g('กินปลา 2 มื้อ/สัปดาห์','แพทย์ผิวหนังแนะนำเนื้อปลาเป็นอาหารคุณภาพดีสำหรับผู้ป่วยสะเก็ดเงิน เช่น ปลาทู ปลาซาบะ นึ่งหรือย่างดีกว่าทอด (2 มื้อ/สัปดาห์เป็นเกณฑ์ของแอป)',W.fish,2);
  if(n>=3&&W.whole<3)g('ข้าวกล้องหรือธัญพืชไม่ขัดสี 3 มื้อ/สัปดาห์','แพทย์ผิวหนังแนะนำข้าวไม่ขัดสีแทนข้าวขาว ลองข้าวกล้อง ข้าวไรซ์เบอร์รี่ หรือขนมปังโฮลวีต (3 มื้อ/สัปดาห์เป็นเกณฑ์ของแอป)',W.whole,3);
  return W;
}
function DTILE(){const D=dDay(today());return `<button class="link wide" data-go="diet"><span class="ic">${ic('food')}</span><span><strong>บันทึกอาหาร</strong><br><span>${D?'วันนี้ '+fmt(D.kcal,0)+(D.E?'/'+fmt(D.E.target,0):'')+' kcal · คะแนน '+fmt(D.score)+'/10':'ถ่ายรูปอาหาร ดูว่าดีต่อผิวและน้ำหนักแค่ไหน'}</span></span></button>`}
function dStrip(){
  const sel=dday||today(),W=dWeek();
  return `<ul class="week">${W.dates.map(d=>{const D=dDay(d),dt=new Date(d+'T00:00:00'),wd=dt.toLocaleDateString('th-TH',{weekday:'short'});
    return `<li><button class="d${d===sel?' sel':''}${D?'':' empty'}" data-dday="${d}" aria-pressed="${d===sel}" aria-label="${esc(thDate(d))} ${D?'คะแนน '+fmt(D.score)+' จาก 10':'ยังไม่มีบันทึก'}"><small>${esc(wd)}<br>${dt.getDate()}</small><b>${D?fmt(D.score,0):'–'}</b></button></li>`}).join('')}</ul><p class="wkcap">คะแนนอาหารรายวัน (เต็ม 10) · แตะเพื่อดูวันนั้น</p>`;
}
function dayCard(D){
  const E=D.E,kv=(t,v)=>`<div><dt>${t}</dt><dd>${v}</dd></div>`,over=E&&D.kcal>E.target*1.1;
  return `<section class="card obres" aria-live="polite"><div class="obnum"><b>${fmt(D.score)}<small>/10</small></b><div><strong>ทั้งวัน: ${dLab(D.score)}</strong><span>${D.M.length} รายการ · เฉลี่ยรายมื้อ ${fmt(D.base)}${D.adj.length?' · '+D.adj.map(a=>esc(a[0])+' '+(a[1]>0?'+':'')+a[1]).join(' · '):''}</span></div></div>
   <div class="obw"><div class="row"><b>กินแล้ว ${fmt(D.kcal,0)} kcal</b><span class="flag${over?' hi':''}">${E?(D.kcal<=E.target?'เหลืออีก '+fmt(E.target-D.kcal,0):'เกินเป้า '+fmt(D.kcal-E.target,0))+' kcal':'ยังไม่มีเป้า'}</span></div>
   ${E?`<div class="meter" aria-hidden="true"><i class="${over?'hi':''}" style="width:${Math.max(2,Math.min(100,D.kcal/(E.target*1.5)*100))}%"></i><u style="left:calc(66.7% - 1px)"></u></div><p class="note">เป้า ${fmt(E.target,0)} kcal = น้ำหนัก × 30 (${fmt(E.base,0)}) + ออกกำลังกาย ${fmt(E.ex,0)} ตามสูตรของรามาธิบดี${E.lose?' ถ้าต้องการลดน้ำหนัก ให้กินน้อยกว่านี้และออกกำลังกายเพิ่ม':''}</p>`:`<p class="note">กรอกน้ำหนักในบันทึกประจำสัปดาห์ เพื่อดูเป้าพลังงานต่อวัน</p>`}
   <p class="note">วิธีคิดคะแนน: เฉลี่ยคะแนนรายมื้อที่ Claude ประเมิน แล้วบวกลบตามรูปแบบอาหารทั้งวัน เป็นเกณฑ์ของแอป ไม่ใช่มาตรฐานทางการแพทย์</p><dl class="kv">${kv('ผักผลไม้',fmt(D.vf)+'/5 ส่วน')}${kv('ทอด/มัน',D.fat+' มื้อ')}${kv('หวาน',D.sug+' ครั้ง')}${kv('ปลา',D.fish?'มี':'ไม่มี')}</dl></div></section>`;
}
function dFeed(D){
  const A=[],add=(lv,t,d,tag)=>A.push({lv,t,d,tag}),E=D.E,mtx=(S.profile?.tx||[]).includes('mtx');
  if(D.mains<2)add('self','บันทึกให้ครบทุกมื้อ','ตอนนี้มี '+D.mains+' มื้อหลัก ถ่ายรูปให้ครบเช้า กลางวัน เย็น เพื่อประเมินทั้งวันได้แม่นขึ้น','อาหาร');
  if(D.alc)add(mtx?'doctor':'self','มีเครื่องดื่มแอลกอฮอล์',mtx?'แอลกอฮอล์เป็นปัจจัยกระตุ้นให้สะเก็ดเงินกำเริบ ผู้ใช้ยาเมโทเทรกเซตควรแจ้งแพทย์เรื่องการดื่มของคุณ':'แอลกอฮอล์เป็นปัจจัยกระตุ้นให้สะเก็ดเงินกำเริบ ลองกำหนดวันงดดื่ม และดื่มน้ำเปล่าแทน','อาหาร');
  if(E&&D.mains>=2&&D.kcal>E.target*1.1)add('self','วันนี้กินเกินเป้า '+fmt(D.kcal-E.target,0)+' kcal','มื้อถัดไปลดข้าวหรือเส้นลงครึ่งทัพพี เลี่ยงเครื่องดื่มหวาน หรือออกกำลังกายเพิ่ม เพราะถ้ากินมากกว่าที่ร่างกายต้องการ ต้องใช้พลังงานส่วนเกินด้วยการเคลื่อนไหว','น้ำหนัก');
  if(D.mains>=2&&D.vf<5)add('self','ผักผลไม้ '+fmt(D.vf)+'/5 ส่วน','แพทย์ผิวหนังแนะนำผักและผลไม้ที่ไม่หวานจัด เติมผักให้ได้ครึ่งจาน และกินผลไม้สดแทนขนม (5 ส่วน/วันเป็นเกณฑ์ของแอป)','อาหาร');
  if(D.fat>=2)add('self','ของทอดหรืออาหารมัน '+D.fat+' มื้อ','แพทย์ผิวหนังแนะนำให้หลีกเลี่ยงอาหารทอดและไขมันอิ่มตัว เปลี่ยนเป็นต้ม นึ่ง ย่าง หรือยำ ซึ่งช่วยคุมพลังงานด้วย','อาหาร');
  if(D.sug>=1)add('self','มีของหวานหรือน้ำหวาน '+D.sug+' ครั้ง','แพทย์ผิวหนังแนะนำให้หลีกเลี่ยงน้ำตาลสูง ขนมหวาน และน้ำอัดลม สั่งหวานน้อยหรือไม่หวาน หรือเปลี่ยนเป็นน้ำเปล่า ชาไม่หวาน ผลไม้สด','อาหาร');
  const low=[...D.M].sort((a,b)=>a.score-b.score)[0];if(low&&low.score<6&&low.improve)add('self','ปรับ'+mealName(low.meal)+': '+low.food,low.improve,'อาหาร');
  if(D.score>=8&&D.mains>=2)add('good','วันนี้กินดีมาก','อาหารสมดุล ผักพอ และไม่หนักเกินไป ทำแบบนี้ต่อเนื่องนะ','อาหาร');
  const rank={urgent:0,doctor:1,self:2,good:3};return A.sort((x,y)=>rank[x.lv]-rank[y.lv]);
}
function mealHTML([k,name],date){
  const M=dLog().filter(x=>x.date===date&&x.meal===k),kc=M.reduce((a,x)=>a+(x.kcal||0),0);
  const ent=M.map(x=>`<div class="dent">${x.thumb&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.thumb)?`<img class="dth" src="${x.thumb}" alt="">`:`<span class="dth">${ic('food')}</span>`}<div class="db"><strong>${esc(x.food)}</strong><span class="meta">${fmt(x.kcal,0)} kcal <span class="dsc${x.score<6?' lo':''}">${fmt(x.score,0)}/10 · ${dLab(x.score)}</span></span>${x.good?`<p>✓ ${esc(x.good)}</p>`:''}${x.improve?`<p>→ ${esc(x.improve)}</p>`:''}<button type="button" class="btn warn${delArm===x.id?' armed':''}" data-ddel="${esc(x.id)}" aria-label="ลบ ${esc(x.food)}">${delArm===x.id?'ยืนยันลบ':'ลบ'}</button></div></div>`).join('');
  const p=dpend&&dpend.slot===k&&dpend.date===date?dpend:null;
  const P=p?`<div class="dpend">${p.prev?`<img src="${p.prev}" alt="รูปที่เลือก">`:''}<label for="dnote" style="margin:0">${p.prev?'รายละเอียดเพิ่มเติม (ไม่บังคับ)':'กินอะไรบ้าง'}<small>${p.prev?'เช่น กินไปครึ่งจาน ไม่กินหนังไก่ หวานน้อย':'เช่น ข้าวมันไก่ 1 จาน กับชาเย็น'}</small><textarea id="dnote" maxlength="300" style="min-height:72px"${p.busy?' disabled':''}>${esc(p.note||'')}</textarea></label>
    <div class="btnrow"><button type="button" class="btn sm" id="dgo"${p.busy?' disabled':''}>${p.busy?'กำลังวิเคราะห์…':'วิเคราะห์'}</button><button type="button" class="btn ghost" id="dcancel">${p.busy?'หยุด':'ยกเลิก'}</button></div>
    <p class="dmsg${p.err?' err':''}" role="status">${esc(p.err||(p.busy?'Claude กำลังดู'+(p.prev?'รูป':'รายการ')+' อาจใช้เวลา 10–30 วินาที':''))}</p></div>`:'';
  const add=!p?`<div class="dadd"><label class="btn sm">${ic('camera')}${M.length?'เพิ่มรูป':'ถ่ายรูป'}<input type="file" accept="image/*" class="sr" data-dslot="${k}"></label><button type="button" class="btn ghost" data-dtext="${k}">พิมพ์แทน</button></div>`:'';
  return `<section class="card dmeal" aria-labelledby="ml-${k}"><div class="row"><h3 id="ml-${k}">${name}</h3><span>${M.length?fmt(kc,0)+' kcal':''}</span></div>${ent}${P}${add}</section>`;
}
function goalHTML(g){
  const m=g.limit?Math.max(g.have,g.want*2,2):g.want,w=Math.max(2,Math.min(100,g.have/m*100)),u=g.limit?g.want/m*100:100;
  return `<article class="adv"><span class="badge">${ic('star')}</span><div class="goal"><h3>${esc(g.t)}</h3><div class="meter" aria-hidden="true"><i class="${g.limit&&g.have>g.want?'hi':''}" style="width:${w}%"></i><u style="left:calc(${u}% - 3px)"></u></div><p class="note">7 วันล่าสุด: ${g.limit?g.have+' '+(g.u||'ครั้ง')+' · เป้าไม่เกิน '+g.want:g.have+' จาก '+g.want}</p><p>${esc(g.d)}</p>${refLine(refsFor(g.t))}</div></article>`;
}
function vDiet(){
  const date=dday||today(),D=dDay(date),W=dWeek(),isT=date===today(),E0=energy(exDayKcal(date),exWeight());
  const top=D?dayCard(D):`<section class="card obres"><div class="obnum"><b>–<small>/10</small></b><div><strong>${isT?'ยังไม่มีมื้อของวันนี้':'ไม่มีบันทึกวันนั้น'}</strong><span>ถ่ายรูปหรือพิมพ์มื้ออาหารด้านล่าง แล้วจะเห็นคะแนนทั้งวัน</span></div></div>${E0?`<div class="obrange"><span>พลังงานจากอาหารที่ควรได้รับ<small>น้ำหนัก × 30 = ${fmt(E0.base,0)} + ออกกำลังกาย ${fmt(E0.ex,0)} kcal${E0.lose?' · ถ้าต้องการลดน้ำหนัก ให้กินน้อยกว่านี้':''}</small></span><b>${fmt(E0.target,0)} kcal</b></div>`:''}</section>`;
  let wk;
  if(!W.n)wk=`<p class="note">บันทึกอาหารสักสองสามวัน แล้วแอปจะตั้งเป้าหมายรายสัปดาห์ให้จากสิ่งที่คุณกินจริง</p>`;
  else if(W.goals.length)wk=W.goals.slice(0,2).map(goalHTML).join('')+(W.goals.length>2?`<p class="note">เรื่องอื่นที่ปรับได้: ${W.goals.slice(2).map(g=>esc(g.t)).join(' · ')}</p>`:'')+(W.n<3?`<p class="note">ข้อมูลยังมี ${W.n} วัน เป้าหมายจะแม่นขึ้นเมื่อบันทึกครบหลายวัน</p>`:'');
  else wk=advHTML(W.n>=3?{lv:'good',t:'ทำได้ดีทุกเป้าหมาย',d:'7 วันล่าสุดกินผักผลไม้พอ มีปลา และไม่หนักของทอดหรือของหวาน รักษาไว้แบบนี้',tag:'อาหาร'}:{lv:'self',t:'บันทึกต่ออีกสักหน่อย',d:'ข้อมูลยังมี '+W.n+' วัน บันทึกให้ได้อย่างน้อย 3 วันเพื่อตั้งเป้าหมายรายสัปดาห์',tag:'อาหาร'});
  return `<div class="stack">${top}
  <div class="sec-h"><h2>${isT?'มื้ออาหารวันนี้':'มื้ออาหาร '+esc(thDate(date))}</h2></div>
  ${MEALS.map(m=>mealHTML(m,date)).join('')}
  ${D?`<div class="sec-h"><h2>คำแนะนำ${isT?'วันนี้':'วันนั้น'}</h2></div>${dFeed(D).map(advHTML).join('')}`:''}
  <div class="sec-h"><h2>เป้าหมายสัปดาห์นี้</h2>${W.avg!=null?`<span class="flag">เฉลี่ย ${fmt(W.avg)}/10</span>`:''}</div>
  ${wk}
  <details class="card"><summary>หลักการกินสำหรับผู้ป่วยสะเก็ดเงิน</summary><ul>
   <li>คุมน้ำหนักให้อยู่ในเกณฑ์ ผู้ป่วยที่อ้วนมีผื่นรุนแรงมากกว่า (เดลินิวส์/สมาคมแพทย์ผิวหนังฯ, รพ.ชลบุรี 2568)</li>
   <li>เลือกอาหารต้านการอักเสบ: ผัก ผลไม้ไม่หวานจัด ข้าวไม่ขัดสี ถั่ว เนื้อปลา น้ำมันมะกอกหรือน้ำมันรำข้าว (เดลินิวส์/สมาคมแพทย์ผิวหนังฯ)</li>
   <li>หลีกเลี่ยงน้ำตาลสูง ขนมหวาน น้ำอัดลม ข้าวขาว อาหารทอด เนื้อแดง เนื้อติดมัน กะทิ และบะหมี่กึ่งสำเร็จรูป (เดลินิวส์/สมาคมแพทย์ผิวหนังฯ)</li>
   <li>จำกัดเนื้อสัตว์แปรรูป เช่น ไส้กรอก แหนม กุนเชียง (PPTV)</li>
   <li>หลีกเลี่ยงแอลกอฮอล์ ซึ่งเป็นปัจจัยกระตุ้นให้ผื่นกำเริบ (เดลินิวส์/สมาคมแพทย์ผิวหนังฯ)</li>
   <li>พลังงานที่ควรได้รับต่อวัน ≈ น้ำหนักตัว × 30 kcal ถ้ากินมากกว่านี้ต้องเพิ่มการเคลื่อนไหว (รามาธิบดี)</li>
   <li>ผู้ที่มีเบาหวาน ความดันสูง ไขมันสูง หรือโรคไต ควรปรึกษาแพทย์หรือนักกำหนดอาหารเรื่องอาหารเฉพาะโรค</li></ul>
   <p class="sub-h" style="margin-top:14px">แหล่งอ้างอิง</p>${refList(['dn_pso','r3_obese','pptv_food','rama_obese','r3_mtx','th_cpg'])}</details>
  <p class="note">ชื่ออาหาร พลังงาน และคะแนน ประเมินจากรูปโดย Claude อาจคลาดเคลื่อนได้ ใช้เป็นแนวทางเท่านั้น รูปและข้อความจะถูกส่งผ่านเซิร์ฟเวอร์ของแอปไปให้ Claude (Anthropic) วิเคราะห์ วิเคราะห์ได้จำนวนจำกัดต่อวัน และแอปเก็บรูปย่อไว้ 14 วัน</p>
  <span id="status" role="status"></span></div>`;
}
async function dImg(file){
  let src;
  try{src=await createImageBitmap(file,{imageOrientation:'from-image'})}catch(e){
    src=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=r.result};r.onerror=rej;r.readAsDataURL(file)})}
  const W=src.width,H=src.height;if(!W||!H)throw 0;
  const draw=(max,sq)=>{const c=document.createElement('canvas'),x=c.getContext('2d');
    if(sq){const s=Math.min(W,H);c.width=c.height=max;x.drawImage(src,(W-s)/2,(H-s)/2,s,s,0,0,max,max)}
    else{const k=Math.min(1,max/Math.max(W,H));c.width=Math.round(W*k);c.height=Math.round(H*k);x.drawImage(src,0,0,c.width,c.height)}return c};
  const full=draw(1280).toDataURL('image/jpeg',0.85);
  return{b64:full.slice(full.indexOf(',')+1),thumb:draw(128,true).toDataURL('image/jpeg',0.6),prev:draw(640).toDataURL('image/jpeg',0.75)};
}
const DERR={
  daily_limit:'วันนี้ใช้การวิเคราะห์ครบจำนวนแล้ว (จำกัดต่อวันเพื่อควบคุมค่าใช้จ่าย) ลองใหม่พรุ่งนี้',
  rate_limited:'ระบบวิเคราะห์ไม่ว่างชั่วคราว ลองใหม่ในอีกสักครู่',
  session_expired:'หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่',
  not_configured:'เซิร์ฟเวอร์ยังไม่ได้ตั้งค่าการวิเคราะห์อาหาร กรุณาแจ้งผู้ดูแลเว็บไซต์',
  network:'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่',
  image_rejected:'ใช้รูปนี้ไม่ได้ ลองรูปอื่น หรือกดยกเลิกแล้วพิมพ์แทน',
  refused:'วิเคราะห์รายการนี้ไม่ได้ ลองพิมพ์รายการอาหารแทน',
};
async function dAnalyze(){
  const p=dpend;if(!p||p.busy)return;
  const n0=$('#dnote');if(n0)p.note=n0.value.trim();
  if(!p.b64&&!p.note){p.err='พิมพ์รายการอาหารก่อน';render();return}
  p.busy=true;p.err='';p.ctl=new AbortController();render();
  const pr=S.profile||{},kg=exWeight(),b=bmi(kg),a=age();
  const ctx={sex:pr.sex||'',age:a,bmi:b?Math.round(b*10)/10:null,conds:pr.conds||[],mtx:(pr.tx||[]).includes('mtx')};
  try{
    const r=await api.analyzeMeal({meal:p.slot,note:p.note,image:p.b64||null,ctx},p.ctl.signal);
    if(dpend!==p)return;
    if(!r||typeof r!=='object'||r.notfood===true){p.busy=false;p.err=p.b64?'ไม่พบอาหารในรูป ลองถ่ายใหม่ให้เห็นจานชัด ๆ หรือกดยกเลิกแล้วพิมพ์แทน':'ไม่เข้าใจรายการ ลองพิมพ์ชื่ออาหารให้ชัดขึ้น';render();return}
    const n=(v,lo,hi)=>{const x=Number(v);return Number.isFinite(x)?Math.max(lo,Math.min(hi,x)):0},s=(v,m)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,m),t=v=>v===true;
    S.dlog=dLog();S.dlog.push({id:'f'+Date.now().toString(36),date:p.date,meal:p.slot,thumb:p.thumb||null,note:p.note,food:s(r.food,80)||'อาหาร',kcal:Math.round(n(r.kcal,0,4000)),score:Math.round(n(r.score,0,10)),veg:Math.round(n(r.veg,0,10)*2)/2,fruit:Math.round(n(r.fruit,0,10)*2)/2,fatty:t(r.fatty),sugary:t(r.sugary),processed:t(r.processed),redmeat:t(r.redmeat),fish:t(r.fish),whole:t(r.wholegrain),alcohol:t(r.alcohol),good:s(r.good,200),improve:s(r.improve,200)});
    dpend=null;delArm=null;render();save();
  }catch(e){
    if(dpend!==p)return;p.busy=false;const c=e&&e.code;
    if(c==='cancelled'){p.err='';render();return}
    p.err=DERR[c]||'วิเคราะห์ไม่สำเร็จ ลองกดวิเคราะห์อีกครั้ง';render();
  }
}

/* ---- import from the Claude artifact's "copy all data (JSON)" ---- */
function doImport(){
  const raw=($('#f-import')?.value||'').trim();
  let o;try{o=JSON.parse(raw)}catch(e){importMsg={t:'อ่านข้อมูลไม่ได้ กรุณาวาง JSON ที่คัดลอกมาทั้งหมด',err:true};render();return}
  if(!o||typeof o!=='object'||!Array.isArray(o.entries)){importMsg={t:'ไม่พบข้อมูลบันทึกใน JSON นี้',err:true};render();return}
  const okId=x=>x&&typeof x==='object'&&/^[A-Za-z0-9_-]{1,40}$/.test(String(x.id||''))&&/^\d{4}-\d{2}-\d{2}$/.test(String(x.date||''));
  let added=0;
  for(const k of COLS){
    const have=new Set((S[k]||[]).map(x=>x.id)),inc=(Array.isArray(o[k])?o[k]:[]).filter(okId).filter(x=>!have.has(x.id));
    S[k]=[...(S[k]||[]),...inc.map(x=>snap(x))];added+=inc.length;
  }
  const prof=!S.profile&&o.profile&&typeof o.profile==='object';
  if(prof)S.profile={...o.profile,consent:true};
  importMsg={t:added||prof?'นำเข้าแล้ว '+added+' รายการ'+(prof?' และข้อมูลส่วนตัว':'')+' กำลังบันทึกขึ้นระบบ…':'ไม่มีรายการใหม่ให้นำเข้า (มีอยู่แล้วทั้งหมด)',err:false};
  render();save();
}

function render(){
  if(dpend){const n=$('#dnote');if(n&&!n.disabled)dpend.note=n.value}
  if(!S.profile)view='profile';
  document.body.classList.toggle('onb',!S.profile);
  document.querySelectorAll('#nav button').forEach(b=>{const on=b.dataset.v===view;if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');b.disabled=!S.profile&&b.dataset.v!=='profile'});
  header();
  $('#view').innerHTML=({home:vHome,log:vLog,advice:vAdvice,history:vHistory,profile:vProfile,obesity:vObesity,exercise:vExercise,diet:vDiet}[view])();
  chartRO.disconnect();const f=$('#fig');if(f){chartRO.observe(f);drawChart()}
  if(view==='obesity')obUpdate();
  if(view==='exercise')exUpdate();
}
function go(v){
  if(v==='summary'){go('advice');const s=$('#sumsec');if(s)s.scrollIntoView({block:'start'});return}
  view=v;if(v!=='log'){editId=null;preset=null}delArm=null;importMsg=null;render();window.scrollTo({top:0})}
async function copy(t){try{await navigator.clipboard.writeText(t);status('คัดลอกแล้ว')}catch(e){status('คัดลอกไม่ได้ กรุณาเลือกข้อความแล้วคัดลอกเอง',true)}}

function bind(){
$('#nav').addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(b&&!b.disabled&&loaded){preset=null;editId=null;go(b.dataset.v)}});
document.body.addEventListener('click',e=>{
  const t=e.target.closest('#hd button,#view button,#banner button');if(!t)return;
  if(t.id==='retryLoad')return load();
  if(t.id==='logout'){t.disabled=true;saveChain.finally(()=>signOut());return}
  if(!loaded)return;
  if(t.dataset.red!=null){editId=null;preset={red:Number(t.dataset.red)};view='log';delArm=null;render();window.scrollTo({top:0});return}
  if(t.dataset.go)return go(t.dataset.go);
  if(t.dataset.edit){editId=t.dataset.edit;preset=null;view='log';render();window.scrollTo({top:0});return}
  if(t.dataset.dday){dday=t.dataset.dday===today()?null:t.dataset.dday;delArm=null;render();return}
  if(t.dataset.dtext){if(dpend&&dpend.busy)return;dpend={slot:t.dataset.dtext,date:dday||today(),b64:null,note:'',busy:false,err:''};delArm=null;render();const n=$('#dnote');if(n)n.focus();return}
  if(t.dataset.ddel){if(delArm!==t.dataset.ddel){delArm=t.dataset.ddel;render();return}S.dlog=dLog().filter(x=>x.id!==t.dataset.ddel);delArm=null;render();save();return}
  if(t.id==='dgo')return dAnalyze();
  if(t.id==='dcancel'){if(dpend&&dpend.busy)dpend.ctl&&dpend.ctl.abort();else{dpend=null;render()}return}
  if(t.dataset.exdel){if(delArm!==t.dataset.exdel){delArm=t.dataset.exdel;render();return}S.exlog=(S.exlog||[]).filter(x=>x.id!==t.dataset.exdel);delArm=null;const tw=thisWeek();if(tw)tw.exercise=exWeek().aer;render();save();return}
  if(t.dataset.del){if(delArm!==t.dataset.del){delArm=t.dataset.del;render();return}S.entries=S.entries.filter(x=>x.id!==t.dataset.del);delArm=null;render();save();return}
  if(t.id==='cancelEdit')return go('history');
  if(t.id==='copySum')return copy($('#sum').value);
  if(t.id==='copyAll')return copy(JSON.stringify(S,null,1));
  if(t.id==='doImport')return doImport();
  if(t.id==='wipe'){
    if(delArm!=='all'){delArm='all';render();return}
    S=EMPTY();dpend=null;delArm=null;importMsg=null;render();
    saveChain=saveChain.then(()=>api.wipe()).then(()=>{synced=EMPTY();status('ลบข้อมูลทั้งหมดแล้ว')}).catch(e=>status(SAVEERR[e&&e.code]||'ลบข้อมูลบนระบบไม่สำเร็จ กรุณาลองใหม่',true));
  }
});
const obIn=e=>{if(e.target.closest('#obf'))obUpdate();if(e.target.closest('#exf'))exUpdate()};
$('#view').addEventListener('input',obIn);
$('#view').addEventListener('change',async e=>{
  const t=e.target;if(!t.matches||!t.matches('input[data-dslot]'))return;const f=t.files&&t.files[0];if(!f||(dpend&&dpend.busy))return;
  const slot=t.dataset.dslot,date=dday||today();
  try{const c=await dImg(f);dpend={slot,date,b64:c.b64,thumb:c.thumb,prev:c.prev,note:'',busy:false,err:''}}
  catch(err){dpend={slot,date,b64:null,note:'',busy:false,err:'เปิดรูปนี้ไม่ได้ ลองรูปอื่น หรือพิมพ์รายการอาหารแทน'}}
  delArm=null;render();
});$('#view').addEventListener('change',obIn);
$('#view').addEventListener('input',e=>{if(e.target.type==='range'){const o=$('#o-'+e.target.name);if(o)o.textContent=e.target.value}});
$('#view').addEventListener('submit',e=>{
  const f=e.target;if(!['logf','exf','obf','proff'].includes(f.id))return;
  e.preventDefault();if(!loaded)return;
  if(f.id==='logf'){const o=readLog(f);if(editId)S.entries=S.entries.map(x=>x.id===editId?o:x);else S.entries.push(o);editId=null;preset=null;view='home';render();save();window.scrollTo({top:0})}
  if(f.id==='exf'){const s=exDraft();
    if(s.total==null){status('กรอกระยะเวลาทั้งหมด (1–600 นาที)',true);return}
    if(!(s.act>0)){status('เวลาพักมากกว่าเวลาทั้งหมด กรุณาตรวจอีกครั้ง',true);return}
    S.exlog=S.exlog||[];S.exlog.push({id:'x'+Date.now().toString(36),date:s.date>today()?today():s.date,type:s.type,int:s.int,total:s.total,brk:s.brk,bn:s.brk==='y'?s.bn:null,bm:s.brk==='y'?s.bm:null,kg:s.kg,act:s.act,met:s.met,kcal:s.kcal,aer:s.aer});
    const tw=thisWeek();if(tw)tw.exercise=exWeek().aer;
    delArm=null;render();save();window.scrollTo({top:0});return}
  if(f.id==='obf'){const o=obDraft();
    if(o.weight==null&&o.waist==null){status('กรอกน้ำหนัก (25–300 กก.) หรือรอบเอว (40–200 ซม.) ก่อนบันทึก',true);return}
    S.profile={...S.profile,...(o.sex?{sex:o.sex}:{}),...(o.height!=null?{height:String(o.height)}:{})};
    const tw=thisWeek();
    if(tw){if(o.weight!=null)tw.weight=o.weight;if(o.waist!=null)tw.waist=o.waist}
    else S.entries.push({id:'e'+Date.now().toString(36),date:today(),weight:o.weight,waist:o.waist,bsa:null,sbp:null,dbp:null,fbs:null,exercise:null,sleep:null,alcohol:null,red:null,thick:null,scale:null,itch:null,pain:null,qol:null,stress:null,joint:'',meds:'',note:'',wide:false,pus:false,fever:false,smoke:false,q2a:false,q2b:false,trig:[]});
    view='home';render();save();window.scrollTo({top:0});return}
  if(f.id==='proff'){const d=new FormData(f);
    if(d.get('consent')!=='on'){$('#perr').textContent='กรุณายินยอมการเก็บข้อมูลก่อนเริ่มใช้งาน';return}
    const by=num(d.get('birthYear'));const ag=ageOf(by);if(by&&ag==null){$('#perr').textContent='กรุณากรอกปีเกิดเป็น พ.ศ. 4 หลัก เช่น 2530';return}
    if(ag!=null&&ag<18){$('#perr').textContent='แอปนี้ออกแบบสำหรับผู้ใหญ่อายุ 18 ปีขึ้นไป กรุณาปรึกษาแพทย์ผู้ดูแลโดยตรง';return}
    const first=!S.profile;S.profile={nick:(d.get('nick')||'').trim(),sex:d.get('sex')||'',birthYear:d.get('birthYear')||'',height:d.get('height')||'',conds:CONDS.map(c=>c[0]).filter(k=>d.get('c_'+k)==='on'),tx:TX.map(c=>c[0]).filter(k=>d.get('t_'+k)==='on'),consent:true};
    if(first){view='log'}render();save()}
});
}

/* ---- load the signed-in user's data ---- */
async function load(){
  loaded=false;$('#banner').textContent='';
  $('#hd').innerHTML=`<div class="wrap"><div class="top"><div><span class="eyebrow">บันทึกสะเก็ดเงิน</span><h1>กำลังโหลดข้อมูล…</h1></div></div></div>`;
  $('#view').innerHTML='<p class="note">กำลังโหลดข้อมูลของคุณ…</p>';
  try{
    const d=await api.getState();
    S={profile:d.profile||null,entries:Array.isArray(d.entries)?d.entries:[],exlog:Array.isArray(d.exlog)?d.exlog:[],dlog:Array.isArray(d.dlog)?d.dlog:[]};
    synced=snap(S);loaded=true;view=S.profile?'home':'profile';render();
    if((S.dlog||[]).some(x=>x.thumb&&dayGap(x.date,today())>14))save(); // drop meal photos older than 14 days
  }catch(e){
    if(e&&e.code==='session_expired'){signOut();return}
    $('#view').innerHTML=`<div class="card stack" style="gap:12px"><p style="margin:0">โหลดข้อมูลไม่สำเร็จ ${e&&e.code==='network'?'ตรวจอินเทอร์เน็ตแล้วลองใหม่':'กรุณาลองใหม่อีกครั้ง'}</p><div class="btnrow"><button class="btn sm" id="retryLoad">ลองใหม่</button><button class="btn ghost" id="logout">ออกจากระบบ</button></div></div>`;
  }
}

bind();
load();
}
