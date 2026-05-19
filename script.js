let calendar;
let currentPin="";
let _chatbotPanel=null;
let _chatbotToggle=null;

function cleanupOldData(){
try{
let maxAge=365*24*60*60*1000;
let now=Date.now();
["symptoms","dailyNotes","moodData"].forEach(key=>{
let data=JSON.parse(localStorage.getItem(key));
if(!data) return;
let changed=false;
Object.keys(data).forEach(k=>{
if(now-new Date(k).getTime()>maxAge){delete data[k];changed=true;}
});
if(changed) localStorage.setItem(key,JSON.stringify(data));
});
}catch(e){console.warn("Cleanup error:",e);}
}

function smoothScroll(id){
let el=document.getElementById(id);
if(el) el.scrollIntoView({behavior:"smooth",block:"start"});
}

function fmtDate(d, opts) {
  return d.toLocaleDateString("ar-SA", opts)
    .replace(/[\u200e\u200f]/g, '')
    .replace(/[\u0660-\u0669]/g, c => String.fromCharCode(c.charCodeAt(0) - 1632 + 48));
}

function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}

document.addEventListener("DOMContentLoaded",()=>{

cleanupOldData();

try{

let calendarEl=document.getElementById("calendar");

if(typeof FullCalendar!=="undefined"){
calendar=new FullCalendar.Calendar(calendarEl,{
initialView:"dayGridMonth",
locale:"ar"
});
calendar.render();
}

load();

// Check if first time user
let isFirstTime=!localStorage.getItem("onboardingCompleted");
if(isFirstTime){
showOnboarding();
}else{
initLock();
}

// Auto-analyze if saved data exists
let savedDate=localStorage.getItem("last");
if(savedDate){
analyze();
}

}catch(e){
console.error("Init error:",e);
try{
load();
let isFirstTime=!localStorage.getItem("onboardingCompleted");
if(isFirstTime) showOnboarding();
else initLock();
}catch(e2){
console.error("Fallback error:",e2);
showOnboarding();
}
}

// File input handler for lab image upload
try{
let fileInput=document.getElementById("labImageInput");
if(fileInput){
fileInput.addEventListener("change",function(e){
let files=Array.from(e.target.files);
if(files.length>0){
previewLabImages(files);
}
e.target.value="";
});
}
}catch(e){}

// Restore lab API config (fallback to chatbot key)
try{
if(localStorage.getItem("labApiConfigured")==="true" || localStorage.getItem("apiKey")){
let input=document.getElementById("labApiKey");
if(input) input.value=localStorage.getItem("labApiKey")||localStorage.getItem("apiKey")||"";
input=document.getElementById("labApiEndpoint");
if(input) input.value=localStorage.getItem("labApiEndpoint")||localStorage.getItem("apiEndpoint")||"";
}
}catch(e){}

// Restore chatbot API config
try{
let ep=document.getElementById("apiEndpoint");
let ek=document.getElementById("apiKey");
let em=document.getElementById("apiModel");
if(ep) ep.value=localStorage.getItem("apiEndpoint")||"";
if(ek) ek.value=localStorage.getItem("apiKey")||"";
if(em) em.value=localStorage.getItem("apiModel")||"";
}catch(e){}

// Restore auto-speak button state
if(localStorage.getItem("autoSpeak")==="true"){
let sp=document.getElementById("speakerToggle");
if(sp){
sp.textContent="🔊";
sp.classList.add("active");
}
}

// Cache chatbot element references
_chatbotPanel=document.getElementById("chatbotPanel");
_chatbotToggle=document.getElementById("chatbotToggle");

});

function renderCalendarEvents(last,cycle,duration,ovulation){
if(!calendar) return;
calendar.removeAllEvents();
calendar.addEvent({
title:"الدورة",
start:last.toISOString(),
end:new Date(last.getTime()+duration*86400000).toISOString(),
color:"red"
});
calendar.addEvent({
title:"الإباضة",
start:ovulation.toISOString(),
color:"purple"
});
}

function analyze(){

let date=document.getElementById("lastPeriod").value;
let cycle=parseInt(document.getElementById("cycleLength").value);
let duration=parseInt(document.getElementById("periodDuration").value);

if(!date){

alert("أدخل التاريخ");
return;

}

let selectedDate=new Date(date);
let today=new Date();
today.setHours(0,0,0,0);
if(selectedDate>today){
alert("تاريخ آخر دورة لا يمكن أن يكون في المستقبل");
return;
}

if(cycle<20||cycle>40){
alert("طول الدورة يجب أن يكون بين 20 و 40 يومًا");
return;
}

if(duration<2||duration>10){
alert("مدة الدورة يجب أن تكون بين 2 و 10 أيام");
return;
}

let last=new Date(date);

let next=new Date(last);
next.setDate(last.getDate()+cycle);

let ovulation=new Date(next);
ovulation.setDate(next.getDate()-14);

let fertileStart=new Date(ovulation);
fertileStart.setDate(ovulation.getDate()-4);

let fertileEnd=new Date(ovulation);
fertileEnd.setDate(ovulation.getDate()+1);

let cycleDay=Math.floor((today-last)/(1000*60*60*24))+1;

document.getElementById("next").innerText=fmtDate(next);
document.getElementById("ovulation").innerText=fmtDate(ovulation);
document.getElementById("fertile").innerText=
fmtDate(fertileStart)+" - "+fmtDate(fertileEnd);
document.getElementById("cycleDay").innerText=cycleDay;

renderCalendarEvents(last,cycle,duration,ovulation);

try{
save(date,cycle,duration);
charts(cycle,duration);
advice(cycleDay,duration);

let cycleHistory=JSON.parse(localStorage.getItem("cycleHistory"))||[];
let lastEntry=cycleHistory[cycleHistory.length-1];
if(!lastEntry || lastEntry.date!==date){
cycleHistory.push({date:date,duration:duration});
localStorage.setItem("cycleHistory",JSON.stringify(cycleHistory));
}
calculateStatistics();
loadCycleHistory();
}catch(e){
console.error("Save error:",e);
}

}

function advice(day,duration){

let adviceText="";

if(day<=duration){
adviceText="🔴 أنتِ حالياً في فترة الحيض. تأكدي من:<br>- شرب الماء بكثرة<br>- الراحة الكافية<br>- تناول الحديد والأطعمة الغنية بالتغذية<br>- تجنب الإجهاد الشديد";
}
else if(day>duration && day<=10){
adviceText="💚 فترة استعادة النشاط. يمكنك:<br>- زيادة النشاط البدني تدريجياً<br>- الاستمتاع بطاقة عالية<br>- الاهتمام ببشرتك<br>- القيام بالأنشطة الاجتماعية";
}
else if(day>10 && day<=14){
adviceText="💛 فترة الإباضة اقتربت! قد تشعرين ب:<br>- زيادة الطاقة والحافز<br>- تحسن الثقة بالنفس<br>- هذا الوقت مثالي لبدء المشاريع الجديدة<br>- استفيدي من الطاقة العالية";
}
else if(day>14 && day<=18){
adviceText="💜 فترة الخصوبة. أهم النصائح:<br>- إذا كنتِ تخططين للحمل: تأكدي من ممارسة العلاقة الحميمة<br>- الراحة والاسترخاء<br>- تجنب الكافيين بكثرة<br>- الاعتناء بالصحة العامة";
}
else{
adviceText="🌙 المرحلة الأخيرة من الدورة. قد تعانين من:<br>- تقلبات مزاجية: تقبلي هذا وكوني لطيفة مع نفسك<br>- الرغبة في النوم: يسمح لنفسك بالراحة<br>- الانتباه للعادات الصحية<br>- ممارسة تمارين خفيفة كاليوغا";
}

document.getElementById("adviceText").innerHTML=adviceText;

}

function save(d,c,du){

localStorage.setItem("last",d);
localStorage.setItem("cycle",c);
localStorage.setItem("duration",du);

}

function load(){

let d,c,du;
try{
d=localStorage.getItem("last");
c=localStorage.getItem("cycle");
du=localStorage.getItem("duration");
}catch(e){return;} // localStorage unavailable

let el=document.getElementById("lastPeriod");
if(d && el) el.value=d;
el=document.getElementById("cycleLength");
if(c && el) el.value=c;
el=document.getElementById("periodDuration");
if(du && el) el.value=du;

}

let cycleChartInstance=null;
let fertilityChartInstance=null;

function charts(cycle,duration){

if(typeof Chart==="undefined") return;

if(cycleChartInstance) cycleChartInstance.destroy();
if(fertilityChartInstance) fertilityChartInstance.destroy();

cycleChartInstance=new Chart(document.getElementById("cycleChart"),{

type:"doughnut",

data:{
labels:["مدة الدورة","باقي الدورة"],
datasets:[{
data:[duration,cycle-duration],
backgroundColor:["#ff5db1","#ddd"]
}]
}

});

fertilityChartInstance=new Chart(document.getElementById("fertilityChart"),{

type:"line",

data:{
labels:["بداية","منتصف","الإباضة","نهاية"],
datasets:[{
label:"مستوى الخصوبة",
data:[20,60,100,40],
borderColor:"#ff5db1",
fill:false
}]
}

});

}

document.getElementById("darkMode").onclick=()=>{

document.body.classList.toggle("dark");
let isDark=document.body.classList.contains("dark");
localStorage.setItem("darkMode",isDark);

};

// Apply saved dark mode on load
if(localStorage.getItem("darkMode")==="true"){
document.body.classList.add("dark");
}

// إعداد التواريخ الافتراضية
document.getElementById("symptomDate").valueAsDate=new Date();

// دالة حفظ الأعراض
function saveSymptoms(){

let date=document.getElementById("symptomDate").value;
let symptoms=[];

document.querySelectorAll(".symptom:checked").forEach(s=>{
symptoms.push(s.value);
});

if(!date){
alert("اختر التاريخ أولاً");
return;
}

let symptomsData=JSON.parse(localStorage.getItem("symptoms"))||{};
symptomsData[date]=symptoms;
localStorage.setItem("symptoms",JSON.stringify(symptomsData));

alert("تم حفظ الأعراض بنجاح");

document.querySelectorAll(".symptom").forEach(s=>s.checked=false);

loadSymptomsList();

}

// دالة تحميل قائمة الأعراض
function loadSymptomsList(){

let symptomsData=JSON.parse(localStorage.getItem("symptoms"))||{};
let html="<h4>📋 سجل الأعراض:</h4>";

Object.keys(symptomsData).reverse().slice(0,7).forEach(date=>{
let symptoms=symptomsData[date];
if(symptoms.length>0){
html+="<p><strong>"+esc(date)+":</strong> "+symptoms.map(esc).join(", ")+"</p>";
}
});

document.getElementById("symptomsList").innerHTML=html||"<p>لا توجد أعراض مسجلة</p>";

}

// دوال الملاحظات اليومية
function saveNote(){
let date=document.getElementById("noteDate").value;
let text=document.getElementById("noteText").value.trim();
if(!date){alert("اختر التاريخ أولاً");return;}
if(!text){alert("اكتبي الملاحظة أولاً");return;}
let notesData=JSON.parse(localStorage.getItem("dailyNotes"))||{};
notesData[date]=text;
localStorage.setItem("dailyNotes",JSON.stringify(notesData));
document.getElementById("noteText").value="";
alert("✅ تم حفظ الملاحظة");
loadNotesList();
}

function loadNotesList(){
let notesData=JSON.parse(localStorage.getItem("dailyNotes"))||{};
let container=document.getElementById("notesList");
if(!container) return;
let dates=Object.keys(notesData).sort().reverse().slice(0,10);
if(dates.length===0){
container.innerHTML="<p style='color:#999;text-align:center;'>لا توجد ملاحظات بعد</p>";
return;
}
let html="";
dates.forEach(date=>{
html+=`
<div class="note-item">
<div class="note-date">${fmtDate(new Date(date))}</div>
<div class="note-text">${esc(notesData[date])}</div>
</div>`;
});
container.innerHTML=html;
}

document.getElementById("noteDate").valueAsDate=new Date();

// دالة تفعيل التنبيهات
function enableNotifications(){

let periodAlert=document.getElementById("periodAlert").checked;
let ovulationAlert=document.getElementById("ovulationAlert").checked;
let waterReminder=document.getElementById("waterReminder").checked;
let exerciseReminder=document.getElementById("exerciseReminder").checked;

localStorage.setItem("periodAlert",periodAlert);
localStorage.setItem("ovulationAlert",ovulationAlert);
localStorage.setItem("waterReminder",waterReminder);
localStorage.setItem("exerciseReminder",exerciseReminder);

if(periodAlert||ovulationAlert||waterReminder||exerciseReminder){
if(Notification.permission==="granted"){
showAlerts();
}else if(Notification.permission!=="denied"){
Notification.requestPermission().then(permission=>{
if(permission==="granted"){
showAlerts();
}
});
}
alert("تم تفعيل التنبيهات!");
}else{
alert("تم تعطيل جميع التنبيهات");
}

}

// دالة عرض التنبيهات
let waterIntervalId=null;
let exerciseIntervalId=null;

function showAlerts(){

if(waterIntervalId){clearInterval(waterIntervalId);waterIntervalId=null;}
if(exerciseIntervalId){clearInterval(exerciseIntervalId);exerciseIntervalId=null;}

let last=localStorage.getItem("last");
let cycle=parseInt(localStorage.getItem("cycle"))||28;

if(!last) return;

let lastDate=new Date(last);
let today=new Date();
let daysUntilNext=cycle-Math.floor((today-lastDate)/(1000*60*60*24));
let daysUntilOvulation=14-Math.floor((today-lastDate)/(1000*60*60*24));

if(document.getElementById("periodAlert").checked && daysUntilNext===3){
new Notification("⏰ تنبيه الدورة",{body:"دورتك ستبدأ بعد 3 أيام!"});
}

if(document.getElementById("ovulationAlert").checked && daysUntilOvulation===0){
new Notification("🥚 تنبيه الإباضة",{body:"اليوم هو يوم الإباضة!"});
}

if(document.getElementById("waterReminder").checked){
waterIntervalId=setInterval(()=>{
new Notification("💧 تذكير الماء",{body:"تأكدي من شرب كوب ماء!"});
},120*60*1000);
}

if(document.getElementById("exerciseReminder").checked){
exerciseIntervalId=setInterval(()=>{
new Notification("🏃‍♀️ النشاط البدني",{body:"وقت جيد لممارسة تمارين خفيفة!"});
},180*60*1000);
}

}

// تحميل الأعراض عند فتح الصفحة
window.addEventListener("load",()=>{
loadCycleHistory();
loadSymptomsList();
loadNotesList();
let periodAlert=localStorage.getItem("periodAlert")==="true";
let ovulationAlert=localStorage.getItem("ovulationAlert")==="true";
let waterReminder=localStorage.getItem("waterReminder")==="true";
let exerciseReminder=localStorage.getItem("exerciseReminder")==="true";

document.getElementById("periodAlert").checked=periodAlert;
document.getElementById("ovulationAlert").checked=ovulationAlert;
document.getElementById("waterReminder").checked=waterReminder;
document.getElementById("exerciseReminder").checked=exerciseReminder;

calculateStatistics();

initLockStatus();

loadMood();
});

// ===== Mood Tracker Functions =====

function setMood(mood){

let today=new Date().toISOString().split("T")[0];

// Save mood to localStorage
let moodData=JSON.parse(localStorage.getItem("moodData"))||{};
moodData[today]=mood;
localStorage.setItem("moodData",JSON.stringify(moodData));

// Update UI
updateMoodUI();

}

function loadMood(){

let today=new Date().toISOString().split("T")[0];
let moodData=JSON.parse(localStorage.getItem("moodData"))||{};
let todayMood=moodData[today];

if(todayMood){
document.getElementById("mood"+todayMood.charAt(0).toUpperCase()+todayMood.slice(1)).classList.add("active");
updateMoodStatus(todayMood);
}

}

function updateMoodUI(){

let today=new Date().toISOString().split("T")[0];
let moodData=JSON.parse(localStorage.getItem("moodData"))||{};
let todayMood=moodData[today];

// Remove active class from all buttons
document.querySelectorAll(".mood-btn").forEach(btn=>btn.classList.remove("active"));

// Add active class to current mood
if(todayMood){
if(todayMood==="good"){
document.getElementById("moodGood").classList.add("active");
}else if(todayMood==="normal"){
document.getElementById("moodNormal").classList.add("active");
}else if(todayMood==="bad"){
document.getElementById("moodBad").classList.add("active");
}
updateMoodStatus(todayMood);
}

}

function updateMoodStatus(mood){

let statusEl=document.getElementById("moodStatus");
let moodMessages={
"good":"✅ شعورك اليوم جيد!",
"normal":"✓ شعور محايد",
"bad":"⚠️ نتمنى لك يوم أفضل"
};

statusEl.innerHTML=moodMessages[mood]||"";

}

// ===== Onboarding Functions =====

function showOnboarding(){

let el=document.getElementById("onboardingScreen");
if(el) el.classList.remove("hidden");

// Set default date to ~1 month ago (today can't be last period)
let past=new Date();
past.setDate(past.getDate()-28);
let input=document.getElementById("onboardingLastPeriod");
if(input) input.value=past.toISOString().split("T")[0];

// Apply dark mode if enabled
try{
if(localStorage.getItem("darkMode")==="true"){
document.body.classList.add("dark");
}
}catch(e){} // localStorage may be unavailable

}

function completeOnboarding(){

let lastPeriod=document.getElementById("onboardingLastPeriod").value;
let cycleLength=document.getElementById("onboardingCycleLength").value;
let duration=document.getElementById("onboardingDuration").value;

if(!lastPeriod){
alert("الرجاء اختيار تاريخ");
return;
}

// Save to localStorage
localStorage.setItem("last",lastPeriod);
localStorage.setItem("cycle",cycleLength);
localStorage.setItem("duration",duration);
localStorage.setItem("onboardingCompleted","true");

// Load values into app
document.getElementById("lastPeriod").value=lastPeriod;
document.getElementById("cycleLength").value=cycleLength;
document.getElementById("periodDuration").value=duration;

// Hide onboarding
document.getElementById("onboardingScreen").classList.add("hidden");

// Show welcome message
alert("🎉 تم إعداد التطبيق! يمكنك الآن البدء في تتبع دورتك");

// Check if lock is enabled and show it
let lockEnabled=localStorage.getItem("lockEnabled")==="true";
if(lockEnabled){
initLock();
}

// Automatically show analysis results
analyze();

}

// ===== PIN Lock Functions =====

function initLock(){

let lockEnabled=localStorage.getItem("lockEnabled")==="true";
let savedPin=localStorage.getItem("appPin");

if(lockEnabled && savedPin){
showLockScreen();
}

}

function initLockStatus(){

let lockEnabled=localStorage.getItem("lockEnabled")==="true";
document.getElementById("enableLock").checked=lockEnabled;
updateLockStatus();

}

function toggleLockSettings(){

let settings=document.getElementById("lockSettings");
let isHidden=settings.classList.contains("hidden");
settings.classList.toggle("hidden");

if(isHidden){
// إغلاق الإعدادات عند الضغط خارجها (une seule fois)
let handler=(e)=>{
if(!e.target.closest("#lockBtn") && !e.target.closest("#lockSettings")){
settings.classList.add("hidden");
document.removeEventListener("click",handler);
}
};
setTimeout(()=>document.addEventListener("click",handler),0);
}

}

async function hashPin(pin){
let enc=new TextEncoder().encode(pin+"::PeriodCheckSalt");
let buf=await crypto.subtle.digest("SHA-256",enc);
return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,"0")).join("");
}

async function setupPin(){

let pin=document.getElementById("pinInput").value;
let enableLock=document.getElementById("enableLock").checked;

if(enableLock && pin.length!==4){
alert("الرجاء إدخال 4 أرقام");
return;
}

if(enableLock && !/^\d{4}$/.test(pin)){
alert("يجب أن تكون جميع الأحرف أرقام");
return;
}

if(enableLock){
localStorage.setItem("appPin",await hashPin(pin));
localStorage.setItem("lockEnabled","true");
alert("✅ تم تفعيل قفل التطبيق بنجاح");
}else{
localStorage.removeItem("appPin");
localStorage.removeItem("lockEnabled");
alert("✅ تم تعطيل قفل التطبيق");
}

document.getElementById("pinInput").value="";
updateLockStatus();

// إغلاق الإعدادات بعد الحفظ
document.getElementById("lockSettings").classList.add("hidden");

}

function updateLockStatus(){

let lockEnabled=localStorage.getItem("lockEnabled")==="true";
let statusEl=document.getElementById("lockStatus");

if(lockEnabled){
statusEl.innerHTML="🔒 القفل مفعل";
statusEl.style.color="green";
}else{
statusEl.innerHTML="🔓 القفل معطل";
statusEl.style.color="gray";
}

}

function showLockScreen(){

document.getElementById("lockScreen").classList.remove("hidden");
currentPin="";
updatePinDisplay();

}

function hideLockScreen(){

document.getElementById("lockScreen").classList.add("hidden");

}

function addPin(digit){

if(currentPin.length<4){
currentPin+=digit;
updatePinDisplay();
}

}

function deletePin(){

currentPin=currentPin.slice(0,-1);
updatePinDisplay();

}

function updatePinDisplay(){

let dots="● ".repeat(currentPin.length);
document.getElementById("pinDisplay").innerText=dots;

}

async function verifyPin(){

let savedPin=localStorage.getItem("appPin");

// Migration: if PIN is still plaintext (4 digits), migrate to hash
if(savedPin && /^\d{4}$/.test(savedPin)){
if(currentPin===savedPin){
localStorage.setItem("appPin",await hashPin(currentPin));
hideLockScreen();
currentPin="";
updatePinDisplay();
return;
}
}else{
let hashed=await hashPin(currentPin);
if(hashed===savedPin){
hideLockScreen();
currentPin="";
updatePinDisplay();
return;
}
}

document.getElementById("lockMessage").innerText="رمز PIN خاطئ! حاولي مرة أخرى";
document.getElementById("lockMessage").style.color="red";
currentPin="";
updatePinDisplay();

setTimeout(()=>{
document.getElementById("lockMessage").innerText="أدخلي رمز PIN الخاص بك";
document.getElementById("lockMessage").style.color="inherit";
},2000);

}

// حساب الإحصائيات
function calculateStatistics(){

let last=localStorage.getItem("last");
let cycle=parseInt(localStorage.getItem("cycle"))||28;
let duration=parseInt(localStorage.getItem("duration"))||5;

// الحصول على سجل الدورات من localStorage
let cycleHistory=JSON.parse(localStorage.getItem("cycleHistory"))||[];

// إذا لم يكن هناك سجل سابق، أضفنا الدورة الحالية
if(cycleHistory.length===0 && last){
cycleHistory.push({date:last,duration:duration});
localStorage.setItem("cycleHistory",JSON.stringify(cycleHistory));
}

if(cycleHistory.length===0){
document.getElementById("avgDuration").innerText="-";
document.getElementById("avgCycle").innerText="-";
document.getElementById("cycleCount").innerText="0";
document.getElementById("maxCycle").innerText="-";
document.getElementById("minCycle").innerText="-";
document.getElementById("cycleTrend").innerText="📊 لا توجد بيانات كافية";
return;
}

// حساب متوسط مدة الدورة
let totalDuration=cycleHistory.reduce((sum,c)=>sum+c.duration,0);
let avgDuration=Math.round(totalDuration/cycleHistory.length);

// حساب متوسط الأيام بين الدورات
let intervals=[];
for(let i=1;i<cycleHistory.length;i++){
let prevDate=new Date(cycleHistory[i-1].date);
let currDate=new Date(cycleHistory[i].date);
let days=Math.floor((currDate-prevDate)/(1000*60*60*24));
if(days>0) intervals.push(days);
}

let avgCycle=intervals.length>0?Math.round(intervals.reduce((a,b)=>a+b,0)/intervals.length):cycle;
let maxCycle=intervals.length>0?Math.max(...intervals):"-";
let minCycle=intervals.length>0?Math.min(...intervals):"-";

// تحديد الاتجاه
let trend="📊 مستقر";
if(intervals.length>=2){
let recent=[intervals[intervals.length-1],intervals[intervals.length-2]];
if(recent[0]>recent[1]+3) trend="📈 يزداد";
if(recent[0]<recent[1]-3) trend="📉 يقل";
}

// تحديث HTML
document.getElementById("avgDuration").innerText=avgDuration;
document.getElementById("avgCycle").innerText=avgCycle;
document.getElementById("cycleCount").innerText=cycleHistory.length;
document.getElementById("maxCycle").innerText=maxCycle;
document.getElementById("minCycle").innerText=minCycle;
document.getElementById("cycleTrend").innerText=trend;

// رسم الرسوم البيانية
if(cycleHistory.length>0){
drawDurationChart(cycleHistory);
}

if(intervals.length>0){
drawCycleIntervalChart(intervals);
}

}

// Store chart instances globally
let durationChartInstance=null;
let cycleIntervalChartInstance=null;

// رسم رسم مدة الدورة
function drawDurationChart(cycleHistory){

if(typeof Chart==="undefined") return;

let ctx=document.getElementById("durationChart");
if(!ctx) return;

// الحد الأقصى من 10 دورات للرسم
let data=cycleHistory.slice(-10).map(c=>c.duration);
let labels=cycleHistory.slice(-10).map(c=>fmtDate(new Date(c.date),{month:"short",day:"numeric"}));
let maxDuration=Math.max(...data,5);
let yMax=Math.ceil(maxDuration/2)*2+2;

// حذف الرسم القديم إذا كان موجوداً
if(durationChartInstance){
durationChartInstance.destroy();
}

durationChartInstance=new Chart(ctx,{
type:"line",
data:{
labels:labels,
datasets:[{
label:"مدة الدورة",
data:data,
borderColor:"#ff5db1",
backgroundColor:"rgba(255,93,177,0.1)",
tension:0.3,
fill:true,
pointRadius:3
}]
},
options:{
responsive:true,
maintainAspectRatio:true,
plugins:{
legend:{display:false},
filler:{propagate:true}
},
scales:{
y:{
beginAtZero:true,
max:yMax,
ticks:{stepSize:2}
},
x:{
ticks:{maxTicksLimit:5}
}
}
}
});

}

// رسم رسم الفترات بين الدورات
function drawCycleIntervalChart(intervals){

if(typeof Chart==="undefined") return;

let ctx=document.getElementById("cycleIntervalChart");
if(!ctx) return;

// الحد الأقصى من 10 فترات للرسم
let data=intervals.slice(-10);
let labels=data.map((_,i)=>"الفترة "+(i+1));

// حذف الرسم القديم إذا كان موجوداً
if(cycleIntervalChartInstance){
cycleIntervalChartInstance.destroy();
}

cycleIntervalChartInstance=new Chart(ctx,{
type:"bar",
data:{
labels:labels,
datasets:[{
label:"الأيام",
data:data,
backgroundColor:"#4bc0c0",
borderColor:"#2ea3a3",
borderWidth:1,
borderRadius:4
}]
},
options:{
responsive:true,
maintainAspectRatio:true,
plugins:{
legend:{display:false}
},
scales:{
y:{
beginAtZero:true,
ticks:{stepSize:5}
},
x:{
ticks:{maxTicksLimit:5}
}
}
}
});

}

// دالة إعادة تعيين الإحصائيات
function resetStatistics(){

if(confirm("هل أنت متأكدة من حذف سجل الدورات كاملاً؟")){
localStorage.removeItem("cycleHistory");
document.getElementById("avgDuration").innerText="-";
document.getElementById("avgCycle").innerText="-";
document.getElementById("cycleCount").innerText="0";
document.getElementById("maxCycle").innerText="-";
document.getElementById("minCycle").innerText="-";
document.getElementById("cycleTrend").innerText="📊 تم إعادة تعيين البيانات";
alert("تم حذف الإحصائيات بنجاح");
loadCycleHistory();
}

}

// عرض سجل الدورات
function loadCycleHistory(){
let cycleHistory=JSON.parse(localStorage.getItem("cycleHistory"))||[];
let container=document.getElementById("cycleHistoryList");
if(!container) return;
if(cycleHistory.length===0){
container.innerHTML='<p class="history-empty">لا توجد دورات مسجلة بعد</p>';
return;
}
let html='';
for(let i=cycleHistory.length-1;i>=0;i--){
let c=cycleHistory[i];
let date=fmtDate(new Date(c.date));
html+=`
<div class="cycle-history-item">
<span class="cycle-history-date">${date}</span>
<span class="cycle-history-duration">المدة: ${c.duration} أيام</span>
</div>`;
}
container.innerHTML=html;
}

// تقرير PDF
async function generatePdfReport(){
if(typeof window.jspdf==="undefined"){
alert("مكتبة PDF غير متوفرة. تحققي من اتصالك بالإنترنت.");
return;
}
if(typeof html2canvas==="undefined"){
alert("مكتبة html2canvas غير متوفرة.");
return;
}
let {jsPDF}=window.jspdf;

let avgDuration=document.getElementById("avgDuration").innerText;
let avgCycle=document.getElementById("avgCycle").innerText;
let cycleCount=document.getElementById("cycleCount").innerText;
let maxCycle=document.getElementById("maxCycle").innerText;
let minCycle=document.getElementById("minCycle").innerText;
let cycleHistory=JSON.parse(localStorage.getItem("cycleHistory"))||[];

let itemsHtml="";
if(cycleHistory.length>0){
let items=cycleHistory.slice(-15).reverse();
items.forEach(c=>{
let date=fmtDate(new Date(c.date));
itemsHtml+=`<div style="padding:3px 0;font-size:13px;">• ${date} - المدة: ${c.duration} أيام</div>`;
});
}

let html=`
<div style="direction:rtl;font-family:'Amiri','Traditional Arabic',Tahoma,serif;padding:25px 30px;width:690px;background:white;color:#222;line-height:1.7;">
<h1 style="text-align:center;color:#ff5db1;font-size:22px;margin:0 0 20px 0;">تقرير الدورة الشهرية</h1>
<div style="font-size:14px;margin-bottom:8px;"><strong>متوسط مدة الدورة:</strong> ${avgDuration!=="-"?avgDuration+" أيام":"لا توجد بيانات"}</div>
<div style="font-size:14px;margin-bottom:8px;"><strong>متوسط الأيام بين الدورات:</strong> ${avgCycle!=="-"?avgCycle+" يوم":"لا توجد بيانات"}</div>
<div style="font-size:14px;margin-bottom:8px;"><strong>عدد الدورات المسجلة:</strong> ${cycleCount}</div>
<div style="font-size:14px;margin-bottom:8px;"><strong>أطول دورة:</strong> ${maxCycle!=="-"?maxCycle+" يوم":"لا توجد بيانات"}</div>
<div style="font-size:14px;margin-bottom:8px;"><strong>أقصر دورة:</strong> ${minCycle!=="-"?minCycle+" يوم":"لا توجد بيانات"}</div>
${itemsHtml?`<h2 style="color:#ff5db1;font-size:17px;margin:20px 0 10px 0;">سجل الدورات:</h2>${itemsHtml}`:""}
</div>
`;

let container=document.createElement("div");
container.innerHTML=html;
container.style.position="absolute";
container.style.left="-9999px";
container.style.top="0";
document.body.appendChild(container);

await document.fonts.ready;

let canvas=await html2canvas(container.firstElementChild,{
scale:2,useCORS:true,logging:false,backgroundColor:"#ffffff"
});

document.body.removeChild(container);

let imgData=canvas.toDataURL("image/jpeg",0.92);
let {width,height}=canvas;
let pdfWidth=210;
let pdfHeight=(height*pdfWidth)/width;

let doc=new jsPDF("p","mm","a4");
let pageHeight=297;
if(pdfHeight<=pageHeight){
doc.addImage(imgData,"JPEG",0,0,pdfWidth,pdfHeight);
}else{
let totalHeight=pdfHeight;
let pos=0;
while(totalHeight>0){
let partHeight=Math.min(totalHeight,pageHeight);
let srcY=(pos/pdfHeight)*height;
let srcH=(partHeight/pdfHeight)*height;
let tc=document.createElement("canvas");
tc.width=canvas.width;
tc.height=srcH;
tc.getContext("2d").drawImage(canvas,0,srcY,canvas.width,srcH,0,0,canvas.width,srcH);
let pi=tc.toDataURL("image/jpeg",0.92);
doc.addImage(pi,"JPEG",0,0,pdfWidth,partHeight);
totalHeight-=partHeight;
pos+=partHeight;
if(totalHeight>0) doc.addPage();
}
}

doc.save("period-check-report.pdf");
}

// ===== Chatbot =====

const chatbotKnowledge={
"مراحل الدورة":{
ar:"تمر الدورة الشهرية بـ 4 مراحل:\n1️⃣ **الحيض** (أيام 1-5): نزول الدم\n2️⃣ **المرحلة الجريبية** (أيام 6-13): استعداد البويضة\n3️⃣ **الإباضة** (أيام 14-16): خروج البويضة\n4️⃣ **المرحلة الأصفرية** (أيام 17-28): استعداد الرحم للحمل",
fr:"Le cycle menstruel a 4 phases:\n1️⃣ **Menstruation** (jours 1-5): saignement\n2️⃣ **Phase folliculaire** (jours 6-13): préparation de l'ovule\n3️⃣ **Ovulation** (jours 14-16): libération de l'ovule\n4️⃣ **Phase lutéale** (jours 17-28): préparation de l'utérus"
},
"أعراض التبويض":{
ar:"علامات الإباضة:\n• زيادة الإفرازات المهبلية (شفافة كبياض البيض)\n• ألم خفيف في أسفل البطن\n• ارتفاع طفيف في درجة الحرارة\n• زيادة الرغبة الجنسية\n• انتفاخ خفيف",
fr:"Signes de l'ovulation:\n• Augmentation des pertes vaginales (blanc d'œuf)\n• Légère douleur dans le bas-ventre\n• Légère hausse de température\n• Augmentation de la libido\n• Léger ballonnement"
},
"douleurs règles":{
ar:"لتخفيف آلام الدورة:\n• كمادات دافئة على البطن\n• شاي الزنجبيل أو البابونج\n• مسكنات (بعد استشارة الطبيب)\n• تمارين خفيفة كالمشي\n• الراحة والنوم الكافي",
fr:"Pour soulager les douleurs des règles:\n• Compresse chaude sur le ventre\n• Tisane gingembre ou camomille\n• Antidouleurs (après avis médical)\n• Exercices légers comme la marche\n• Repos et sommeil suffisant"
},
"grossesse":{
ar:"علامات الحمل المبكرة:\n• تأخر الدورة الشهرية\n• غثيان صباحي\n• تعب وإرهاق\n• ألم في الثديين\n• كثرة التبول\n⚠️ تأكدي باختبار الحمل المنزلي",
fr:"Signes précoces de grossesse:\n• Retard de règles\n• Nausées matinales\n• Fatigue\n• Sensibilité des seins\n• Envie fréquente d'uriner\n⚠️ Confirmez avec un test de grossesse"
},
"alimentation":{
ar:"نصائح غذائية حسب مرحلة الدورة:\n• **الحيض:** حديد (سبانخ، لحم أحمر)\n• **ما بعد الحيض:** فيتامينات (فواكه، خضروات)\n• **الإباضة:** مضادات أكسدة\n• **قبل الدورة:** ماغنيسيوم (موز، شوكولا داكنة)",
fr:"Conseils alimentaires selon le cycle:\n• **Menstruation:** fer (épinards, viande rouge)\n• **Post-règles:** vitamines (fruits, légumes)\n• **Ovulation:** antioxydants\n• **Pré-règles:** magnésium (banane, chocolat noir)"
},
"symptômes":{
ar:"الأعراض الشائعة حسب المرحلة:\n• **الحيض:** ألم، تعب، صداع\n• **الإباضة:** إفرازات، ألم خفيف\n• **قبل الدورة:** تقلب مزاج، انتفاخ، قلق\n• **طوال الدورة:** إرهاق، تغيرات في الشهية",
fr:"Symptômes courants par phase:\n• **Menstruation:** douleur, fatigue, maux de tête\n• **Ovulation:** pertes, légère douleur\n• **Pré-règles:** sautes d'humeur, ballonnements, anxiété\n• **Pendant le cycle:** fatigue, changements d'appétit"
},
"hormones":{
ar:"الهرمونات الرئيسية:\n• **الإستروجين:** يزداد قبل الإباضة، يحسن المزاج\n• **البروجسترون:** يزداد بعد الإباضة، قد يسبب النعاس\n• **FSH:** يحفز نمو البويضة\n• **LH:** يحفز الإباضة",
fr:"Hormones principales:\n• **Œstrogène:** augmente avant l'ovulation, améliore l'humeur\n• **Progestérone:** augmente après l'ovulation, peut causer somnolence\n• **FSH:** stimule la croissance de l'ovule\n• **LH:** déclenche l'ovulation"
},
"exercise":{
ar:"الرياضة حسب الدورة:\n• **الحيض:** تمارين خفيفة (مشي، يوجا)\n• **ما بعد الحيض:** تمارين متوسطة\n• **الإباضة:** تمارين عالية الكثافة\n• **قبل الدورة:** تمارين استرخاء",
fr:"Sport selon le cycle:\n• **Menstruation:** exercices légers (marche, yoga)\n• **Post-règles:** exercices modérés\n• **Ovulation:** exercices intenses\n• **Pré-règles:** exercices de relaxation"
},
"sommeil":{
ar:"نصائح للنوم الجيد:\n• 7-9 ساعات يومياً\n• تجنب الكافيين قبل النوم\n• روتين ثابت للنوم\n• غرفة مظلمة وهادئة\n• تمارين التنفس قبل النوم",
fr:"Conseils pour bien dormir:\n• 7-9 heures par jour\n• Éviter la caféine le soir\n• Routine de sommeil régulière\n• Chambre sombre et calme\n• Exercices de respiration"
},
"stress":{
ar:"للتخفيف من التوتر:\n• تمارين التنفس العميق\n• المشي في الطبيعة\n• الكتابة والتعبير عن المشاعر\n• التحدث مع صديقة\n• تجنب الإرهاق",
fr:"Pour réduire le stress:\n• Exercices de respiration profonde\n• Marche en nature\n• Écrire et exprimer ses émotions\n• Parler avec une amie\n• Éviter le surmenage"
},
"fertilité":{
ar:"فترة الخصوبة:\n• تبدأ قبل الإباضة بـ 4 أيام\n• تنتهي بعد الإباضة بيوم\n• أفضل وقت للحمل: يوم الإباضة وما قبله بـ 2-3 أيام\n• يمكن متابعتها بفحص الإفرازات ودرجة الحرارة",
fr:"Période de fertilité:\n• Commence 4 jours avant l'ovulation\n• Se termine 1 jour après l'ovulation\n• Meilleur moment pour conception: jour d'ovulation et 2-3 jours avant\n• Suivi possible via pertes et température"
}
};

function getPhaseForDate(targetDateStr){
let target=new Date(targetDateStr);
let cycleHistory=JSON.parse(localStorage.getItem("cycleHistory"))||[];
let cycle=parseInt(localStorage.getItem("cycle"))||28;
let duration=parseInt(localStorage.getItem("duration"))||5;

for(let i=0;i<cycleHistory.length;i++){
let cycleStart=new Date(cycleHistory[i].date);
let cycleEnd=new Date(cycleStart);
cycleEnd.setDate(cycleEnd.getDate()+cycle);

if(target>=cycleStart && target<cycleEnd){
let dayDiff=Math.floor((target-cycleStart)/(1000*60*60*24))+1;
if(dayDiff<=duration) return{phase:"menstrual",labelAr:"الحيض",labelFr:"Menstruation",day:dayDiff};
let ovulationDay=cycle-14;
if(dayDiff>=ovulationDay-4 && dayDiff<=ovulationDay+1) return{phase:"ovulation",labelAr:"الإباضة",labelFr:"Ovulation",day:dayDiff};
if(dayDiff>ovulationDay+1) return{phase:"luteal",labelAr:"الأصفرية",labelFr:"Lutéale",day:dayDiff};
return{phase:"follicular",labelAr:"الجريبية",labelFr:"Folliculaire",day:dayDiff};
}
}
return null;
}

function buildChatContext(){
let context={phase:null,recentSymptoms:[],recentMood:null};
let today=new Date().toISOString().split("T")[0];
let symptomsData=JSON.parse(localStorage.getItem("symptoms"))||{};
let moodData=JSON.parse(localStorage.getItem("moodData"))||{};
let recentDates=Object.keys(symptomsData).sort().reverse().slice(0,5);
recentDates.forEach(d=>{
context.recentSymptoms.push({date:d,symptoms:symptomsData[d]});
});
let todayMood=moodData[today];
if(todayMood) context.recentMood=todayMood;
context.phase=getPhaseForDate(today);
return context;
}

function findLocalAnswer(msg){
let msgLower=msg.toLowerCase();
let best={key:null,score:0};
for(let key in chatbotKnowledge){
let score=0;
if(msgLower.includes(key)) score+=10;
let words=key.split(/[\s_]+/);
words.forEach(w=>{if(msgLower.includes(w))score+=3;});
if(score>best.score){best={key,score};}
}
if(best.score>=5 && best.key){
let ctx=buildChatContext();
let phaseInfo="";
if(ctx.phase){
phaseInfo=`\n\n*(بناءً على دورتك: أنت حالياً في مرحلة ${ctx.phase.labelAr})*`;
}
return chatbotKnowledge[best.key].ar+phaseInfo+"\n\n---\n"+chatbotKnowledge[best.key].fr;
}
return null;
}

let chatbotSession=[];

async function sendMessage(){
let input=document.getElementById("chatbotInput");
let msg=input.value.trim();
if(!msg) return;
input.value="";

addChatMessage(msg,"user");

let loadingMsg=document.createElement("div");
loadingMsg.className="chatbot-msg bot";
loadingMsg.id="chatbotLoading";
loadingMsg.textContent="⏳ جاري التفكير...";
document.getElementById("chatbotMessages").appendChild(loadingMsg);
document.getElementById("chatbotMessages").scrollTop=document.getElementById("chatbotMessages").scrollHeight;

let reply=await getChatbotReply(msg);
let loadingEl=document.getElementById("chatbotLoading");
if(loadingEl) loadingEl.remove();

if(reply){
addChatMessage(reply,"bot");
}else{
addChatMessage("عذراً، حدث خطأ. تحققي من إعدادات API وحاولي مجدداً 💕","bot");
}
}

function addChatMessage(text,sender){
let div=document.createElement("div");
div.className="chatbot-msg "+sender;
let isRtl=/[\u0600-\u06FF]/.test(text);
div.style.direction=isRtl?"rtl":"ltr";
div.style.textAlign=isRtl?"right":"left";
div.innerHTML=esc(text).replace(/\n/g,"<br>");
document.getElementById("chatbotMessages").appendChild(div);
document.getElementById("chatbotMessages").scrollTop=document.getElementById("chatbotMessages").scrollHeight;
}

function sendQuickQuestion(q){
document.getElementById("chatbotInput").value=q;
sendMessage();
}

function toggleChatbot(){
let panel=_chatbotPanel||document.getElementById("chatbotPanel");
let btn=_chatbotToggle||document.getElementById("chatbotToggle");
if(!panel||!btn) return;
let isHidden=panel.classList.toggle("hidden");
btn.innerHTML=isHidden?"💬 المساعد":"✕ إغلاق";
if(isHidden){
btn.style.animation="chatbotPulse 2s ease-in-out infinite";
}else{
btn.style.animation="none";
}
}

function toggleChatbotSettings(){
let el=document.getElementById("chatbotSettings");
if(el) el.classList.toggle("hidden");
}

function saveChatbotSettings(){
let ep=document.getElementById("apiEndpoint");
let ek=document.getElementById("apiKey");
let em=document.getElementById("apiModel");
let cs=document.getElementById("chatbotSettings");
if(ep&&ek&&em){
localStorage.setItem("apiEndpoint",ep.value);
localStorage.setItem("apiKey",ek.value);
localStorage.setItem("apiModel",em.value);
// Also share with lab API config
localStorage.setItem("labApiKey",ek.value);
if(ep.value) localStorage.setItem("labApiEndpoint",ep.value);
localStorage.setItem("labApiConfigured","true");
}
if(cs) cs.classList.add("hidden");
alert("✅ تم حفظ إعدادات المساعد");
}

function groqApiRequest(endpoint,apiKey,body){
return new Promise((resolve,reject)=>{
let data=JSON.stringify(body);

// Try Node.js https first (Electron), fallback to fetch (browser)
if(typeof require!=="undefined"){
let url=new URL(endpoint);
let options={
hostname:url.hostname,
path:url.pathname,
method:"POST",
headers:{
"Content-Type":"application/json",
"Authorization":"Bearer "+apiKey,
"Content-Length":Buffer.byteLength(data)
},
timeout:30000
};
let req=require("https").request(options,res=>{
let chunks=[];
res.on("data",c=>chunks.push(c));
res.on("end",()=>{
let raw=Buffer.concat(chunks).toString();
try{
let parsed=JSON.parse(raw);
if(res.statusCode>=200&&res.statusCode<300){
resolve(parsed);
}else{
reject({status:res.statusCode,body:parsed,raw});
}
}catch(e){
reject({status:res.statusCode,body:null,raw});
}
});
});
req.on("error",e=>reject({status:0,body:null,error:e.message}));
req.on("timeout",()=>{req.destroy();reject({status:0,body:null,error:"Timeout"});});
req.write(data);
req.end();
}else{
fetch(endpoint,{
method:"POST",
headers:{"Content-Type":"application/json","Authorization":"Bearer "+apiKey},
body:data
}).then(async res=>{
let raw=await res.text();
try{
let parsed=JSON.parse(raw);
if(res.ok){
resolve(parsed);
}else{
reject({status:res.status,body:parsed,raw});
}
}catch(e){
reject({status:res.status,body:null,raw});
}
}).catch(e=>{
reject({status:0,body:null,error:e.message});
});
}
});
}

async function getChatbotReply(msg){
let local=findLocalAnswer(msg);
if(local) return local;

let endpoint=localStorage.getItem("apiEndpoint")||"https://api.groq.com/openai/v1/chat/completions";
let apiKey=localStorage.getItem("apiKey");
let model=localStorage.getItem("apiModel")||"llama-3.3-70b-versatile";

if(!apiKey){
return "🔑 لم يتم إعداد مفتاح API بعد.\n\n📌 لإعداد المساعد:\n1️⃣ افتحي إعدادات API (⚙️)\n2️⃣ أدخلي مفتاح API الخاص بك\n3️⃣ احفظي الإعدادات\n\n💡 يمكنك استخدام OpenAI ou Groq (gratuit).\n\nفي الوقت الحالي، يمكنني الإجابة على الأسئلة الأساسية عن الدورة.";
}

chatbotSession.push({role:"user",content:msg});
if(chatbotSession.length>20) chatbotSession=chatbotSession.slice(-20);

let ctx=buildChatContext();
let systemPrompt="أنت مساعد صحي متخصص في الدورة الشهرية وصحة المرأة. أجب باللغة العربية أو الفرنسية حسب لغة السؤال. كن لطيفاً ومشجعاً. قدم معلومات دقيقة.";
if(ctx.phase){
systemPrompt+=`\nسياق المستخدمة حالياً: مرحلة ${ctx.phase.labelAr} (اليوم ${ctx.phase.day} من الدورة).`;
}
if(ctx.recentSymptoms.length>0){
systemPrompt+=`\nأعراضها الأخيرة: ${ctx.recentSymptoms.map(s=>s.date+": "+s.symptoms.join(", ")).join(" | ")}`;
}
if(ctx.recentMood){
systemPrompt+=`\nمزاجها اليوم: ${ctx.recentMood==="good"?"جيد":ctx.recentMood==="normal"?"عادي":"سيئ"}`;
}

try{
let result=await groqApiRequest(endpoint,apiKey,{
model:model,
messages:[{role:"system",content:systemPrompt},...chatbotSession.slice(-10)],
max_tokens:500,
temperature:0.7
});
let reply=result.choices?.[0]?.message?.content;
if(reply){
chatbotSession.push({role:"assistant",content:reply});
return reply;
}
return "عذراً، لم أحصل على رد. حاولي مرة أخرى.";
}catch(err){
if(err.status===401) return "🔑 مفتاح API غير صالح. تحققي من الإعدادات (⚙️).";
if(err.status===400){
let msg=err.body?.error?.message||"";
if(msg.includes("model")) return "❌ الموديل غير متاح. غيري الموديل في الإعدادات (⚙️) إلى 'llama-3.3-70b-versatile'.";
if(msg) return "❌ "+msg;
}
if(err.status===0) return "❌ فشل الاتصال بالخادم: "+(err.error||"خطأ في الشبكة")+".\nتأكدي من اتصالك بالإنترنت ورابط API.";
return "❌ خطأ "+err.status+(err.body?.error?.message?" : "+err.body.error.message:"");
}
}

// Load chatbot settings on startup
let defaultEndpoint="https://api.groq.com/openai/v1/chat/completions";
let defaultModel="llama-3.3-70b-versatile";

if(!localStorage.getItem("apiEndpoint")) localStorage.setItem("apiEndpoint",defaultEndpoint);
let curModel=localStorage.getItem("apiModel");
if(!curModel || curModel==="mixtral-8x7b-32768" || curModel==="llama3-70b-8192"){
localStorage.setItem("apiModel",defaultModel);
}

// ===== Corrélations Intelligentes =====

function analyzeCorrelations(){
let symptomsData=JSON.parse(localStorage.getItem("symptoms"))||{};
let moodData=JSON.parse(localStorage.getItem("moodData"))||{};
let cycle=parseInt(localStorage.getItem("cycle"))||28;
let duration=parseInt(localStorage.getItem("duration"))||5;

let phases={menstrual:{symptoms:{},moodCounts:{good:0,normal:0,bad:0},total:0,nameAr:"الحيض",nameFr:"Menstruation"},
follicular:{symptoms:{},moodCounts:{good:0,normal:0,bad:0},total:0,nameAr:"الجريبية",nameFr:"Folliculaire"},
ovulation:{symptoms:{},moodCounts:{good:0,normal:0,bad:0},total:0,nameAr:"الإباضة",nameFr:"Ovulation"},
luteal:{symptoms:{},moodCounts:{good:0,normal:0,bad:0},total:0,nameAr:"الأصفرية",nameFr:"Lutéale"}};

let allDates=new Set([...Object.keys(symptomsData),...Object.keys(moodData)]);

allDates.forEach(dateStr=>{
let phase=getPhaseForDate(dateStr);
if(!phase) return;
let p=phases[phase.phase];
if(!p) return;
p.total++;

if(symptomsData[dateStr]){
symptomsData[dateStr].forEach(s=>{
p.symptoms[s]=(p.symptoms[s]||0)+1;
});
}

if(moodData[dateStr] && p.moodCounts[moodData[dateStr]]!==undefined){
p.moodCounts[moodData[dateStr]]++;
}
});

return phases;
}

function generateInsights(phases){
let insights=[];

// Symptômes les plus fréquents par phase
for(let key in phases){
let p=phases[key];
if(p.total===0) continue;
let sorted=Object.entries(p.symptoms).sort((a,b)=>b[1]-a[1]);
if(sorted.length>0){
let top=sorted.slice(0,3).map(([s,c])=>`${s} (${Math.round(c/p.total*100)}%)`).join("، ");
insights.push({
type:"top_symptoms",
phase:key,
ar:`في مرحلة **${p.nameAr}**، الأعراض الأكثر شيوعاً: ${top}`,
fr:`En phase **${p.nameFr}**, les symptômes les plus fréquents: ${top}`
});
}
}

// Humeur par phase
for(let key in phases){
let p=phases[key];
if(p.total===0) continue;
let totalMood=p.moodCounts.good+p.moodCounts.normal+p.moodCounts.bad;
if(totalMood>0){
let goodP=Math.round(p.moodCounts.good/totalMood*100);
let badP=Math.round(p.moodCounts.bad/totalMood*100);
insights.push({
type:"mood",
phase:key,
ar:`في مرحلة **${p.nameAr}**: ${goodP}% مزاج جيد، ${badP}% مزاج سيئ`,
fr:`En phase **${p.nameFr}**: ${goodP}% bonne humeur, ${badP}% mauvaise humeur`
});
}
}

// Co-occurrence
let cooccurrence={};
let symptomsData=JSON.parse(localStorage.getItem("symptoms"))||{};
Object.values(symptomsData).forEach(symptoms=>{
if(symptoms.length<2) return;
for(let i=0;i<symptoms.length;i++){
for(let j=i+1;j<symptoms.length;j++){
let pair=[symptoms[i],symptoms[j]].sort();
let key=pair.join("+");
cooccurrence[key]=(cooccurrence[key]||0)+1;
}
}
});
let topPairs=Object.entries(cooccurrence).sort((a,b)=>b[1]-a[1]);
if(topPairs.length>0){
let pair=topPairs[0];
insights.push({
type:"cooccurrence",
phase:"all",
ar:`🔗 أكثر عرضين يظهران معاً: **${pair[0]}** (${pair[1]} مرة)`,
fr:`🔗 Les deux symptômes les plus fréquents ensemble: **${pair[0]}** (${pair[1]} fois)`
});
}

return insights;
}

function generateSmartSuggestion(phases,insights){
let suggestions=[];
let cycleHistory=JSON.parse(localStorage.getItem("cycleHistory"))||[];
let symptomsData=JSON.parse(localStorage.getItem("symptoms"))||{};

// Suggestion basée sur les symptômes pré-menstruels
let luteal=phases.luteal;
if(luteal && luteal.total>=2){
let topLuteal=Object.entries(luteal.symptoms).sort((a,b)=>b[1]-a[1]);
if(topLuteal.length>0){
let s=topLuteal[0][0];
let pct=Math.round(topLuteal[0][1]/luteal.total*100);
if(pct>=40){
suggestions.push({
ar:`💡 **نصيحة:** قبل دورتك غالباً ما تعانين من "${s}" (${pct}%). جربي تقليل الملح والكافيين في الأيام التي تسبق الدورة.`,
fr:`💡 **Conseil:** Avant vos règles, vous souffrez souvent de "${s}" (${pct}%). Essayez de réduire le sel et la caféine les jours précédant vos règles.`
});
}
}
}

// Suggestion basée sur le nombre de cycles
if(cycleHistory.length<3){
suggestions.push({
ar:`💡 **نصيحة:** سجّلي 3 دورات على الأقل للحصول على تحليل أكثر دقة.`,
fr:`💡 **Conseil:** Enregistrez au moins 3 cycles pour une analyse plus précise.`
});
}

// Suggestion si pas assez de symptômes
let totalSymptoms=Object.keys(symptomsData).length;
if(totalSymptoms<3){
suggestions.push({
ar:`💡 **نصيحة:** سجّلي أعراضك يومياً للحصول على ارتباطات دقيقة مع مراحل دورتك.`,
fr:`💡 **Conseil:** Enregistrez vos symptômes quotidiennement pour des corrélations précises avec votre cycle.`
});
}

// Suggestion basée sur l'humeur
let moodPhases=["luteal","menstrual"];
moodPhases.forEach(k=>{
let p=phases[k];
if(p && p.total>=2){
let totalMood=p.moodCounts.good+p.moodCounts.normal+p.moodCounts.bad;
if(totalMood>0){
let badP=Math.round(p.moodCounts.bad/totalMood*100);
if(badP>=50){
suggestions.push({
ar:`💡 **نصيحة:** مزاجك غالباً سيئ في مرحلة ${p.nameAr}. جربي تمارين الاسترخاء والتأمل.`,
fr:`💡 **Conseil:** Votre humeur est souvent mauvaise en phase ${p.nameFr}. Essayez la relaxation et la méditation.`
});
}
}
}
});

return suggestions;
}

function renderCorrelations(){
let container=document.getElementById("correlationsContainer");
if(!container) return;

let allDates=Object.keys(JSON.parse(localStorage.getItem("symptoms"))||{}).length+
Object.keys(JSON.parse(localStorage.getItem("moodData"))||{}).length;

if(allDates===0){
container.innerHTML='<p class="correlations-placeholder">سجّلي بعض الأعراض والمزاج لبدء التحليل</p>';
return;
}

let phases=analyzeCorrelations();
let insights=generateInsights(phases);
let suggestions=generateSmartSuggestion(phases,insights);

let html='';

// Insights cards
html+='<div class="corr-insight"><h4>🔍 ملخص التحليل</h4>';
let hasData=Object.values(phases).some(p=>p.total>0);
if(hasData){
insights.forEach(ins=>{
html+=`<p>${ins.ar}</p><p style="color:#999;font-size:12px">${ins.fr}</p>`;
});
}else{
html+="<p>لا توجد بيانات كافية للتحليل. سجّلي الأعراض والمزاج يومياً.</p>";
}
html+='</div>';

// Smart suggestions
if(suggestions.length>0){
html+='<div class="corr-grid">';
suggestions.forEach(s=>{
html+=`<div class="corr-card"><h4>💡 اقتراح</h4><p>${s.ar}</p><p style="color:#999;font-size:12px">${s.fr}</p></div>`;
});
html+='</div>';
}

// Phase breakdown
html+='<div style="margin-top:16px"><h4 style="color:#ff5db1;margin-bottom:12px">📊 توزيع الأعراض حسب المرحلة</h4><div class="corr-grid">';
for(let key in phases){
let p=phases[key];
if(p.total===0){
html+=`<div class="corr-card"><h4>${p.nameAr}</h4><p style="color:#999">لا توجد بيانات</p></div>`;
continue;
}
let sorted=Object.entries(p.symptoms).sort((a,b)=>b[1]-a[1]);
let list=sorted.slice(0,5).map(([s,c])=>`${s} (${c})`).join("، ")||"لا توجد أعراض";
let moodBar="";
let totalMood=p.moodCounts.good+p.moodCounts.normal+p.moodCounts.bad;
if(totalMood>0){
let g=Math.round(p.moodCounts.good/totalMood*100);
let n=Math.round(p.moodCounts.normal/totalMood*100);
let b=Math.round(p.moodCounts.bad/totalMood*100);
moodBar=`<div style="margin-top:8px;font-size:12px"><span style="color:#4caf50">😊 ${g}%</span> <span style="color:#ff9800">😐 ${n}%</span> <span style="color:#f44336">😣 ${b}%</span></div>`;
}
html+=`<div class="corr-card"><h4>${p.nameAr} <span class="corr-badge phase-${key}">${p.total} يوم</span></h4><p>${list}</p>${moodBar}</div>`;
}
html+='</div></div>';

container.innerHTML=html;
}

// Load correlations on startup and after analysis
function loadCorrelations(){
renderCorrelations();
}

window.addEventListener("load",()=>{
loadCorrelations();
});

// Patch analyze to also update correlations
let originalAnalyze=analyze;
analyze=function(){
originalAnalyze.apply(this,arguments);
setTimeout(loadCorrelations,100);
};

// ===== Voice Mode =====

let recognition=null;
let isRecording=false;
let autoSpeak=false;

function initSpeechRecognition(){
let SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
if(!SpeechRecognition) return false;
recognition=new SpeechRecognition();
recognition.lang="ar-SA";
recognition.continuous=false;
recognition.interimResults=false;
recognition.onresult=function(e){
let transcript=e.results[0][0].transcript;
document.getElementById("chatbotInput").value=transcript;
stopMic();
sendMessage();
};
recognition.onerror=function(){
stopMic();
};
recognition.onend=function(){
stopMic();
};
return true;
}

function toggleMic(){
if(isRecording){
stopMic();
return;
}
if(!recognition && !initSpeechRecognition()){
alert("المتصفح لا يدعم التعرف الصوتي");
return;
}
navigator.mediaDevices.getUserMedia({audio:true}).then(()=>{
isRecording=true;
document.getElementById("micBtn").classList.add("recording");
document.getElementById("micStatus").classList.remove("hidden");
recognition.lang=document.getElementById("chatbotInput").dir==="rtl"?"ar-SA":"fr-FR";
recognition.start();
}).catch(()=>{
alert("الرجاء السماح باستخدام الميكروفون");
});
}

function stopMic(){
isRecording=false;
document.getElementById("micBtn").classList.remove("recording");
document.getElementById("micStatus").classList.add("hidden");
if(recognition) recognition.stop();
}

function toggleAutoSpeak(){
autoSpeak=!autoSpeak;
let btn=document.getElementById("speakerToggle");
btn.textContent=autoSpeak?"🔊":"🔇";
btn.classList.toggle("active");
localStorage.setItem("autoSpeak",autoSpeak);
}

function speakText(text){
if(!autoSpeak) return;
window.speechSynthesis.cancel();
let utterance=new SpeechSynthesisUtterance(text);
utterance.lang="ar-SA";
utterance.rate=0.9;
utterance.pitch=1;
let voices=speechSynthesis.getVoices();
let arabicVoice=voices.find(v=>v.lang.startsWith("ar"));
if(arabicVoice) utterance.voice=arabicVoice;
speechSynthesis.speak(utterance);
}

// Patch addChatMessage to add read button and auto-speak
let originalAddChatMessage=addChatMessage;
addChatMessage=function(text,sender){
originalAddChatMessage(text,sender);
if(sender==="bot"){
let msgs=document.getElementById("chatbotMessages");
let lastMsg=msgs.lastElementChild;
let readBtn=document.createElement("button");
readBtn.className="read-btn";
readBtn.textContent="🔊";
readBtn.title="قراءة الرد";
readBtn.onclick=function(e){
e.stopPropagation();
speakText(text);
};
lastMsg.appendChild(readBtn);
if(autoSpeak) speakText(text);
}
};

// Load auto-speak preference (handled inside DOMContentLoaded)
if(localStorage.getItem("autoSpeak")==="true"){
autoSpeak=true;
}

// Init speech recognition on first interaction
initSpeechRecognition();

// ===== Analyse des analyses médicales =====

function switchLabTab(mode,btn){
if(!btn) return;
document.querySelectorAll(".lab-tab").forEach(t=>t.classList.remove("active"));
btn.classList.add("active");
let textMode=document.getElementById("labTextMode");
let imgMode=document.getElementById("labImageMode");
if(textMode) textMode.classList.toggle("hidden",mode!=="text");
if(imgMode) imgMode.classList.toggle("hidden",mode!=="image");
}

async function previewLabImages(files){
if(!files||files.length===0) return;

// Configure pdf.js worker path (local)
if(typeof pdfjsLib!=="undefined"){
pdfjsLib.GlobalWorkerOptions.workerSrc="lib/pdf.worker.min.js";
}

let preview=document.getElementById("labImagePreview");
document.getElementById("labImageAnalyzeBtn").style.display="block";
document.getElementById("labImageResult").classList.add("hidden");

window._labImages=[];

for(let file of files){
// PDF file — extract text and send to text analysis
if(file.type==="application/pdf"){
preview.innerHTML='<div class="lab-loading">📄 جاري استخراج النص من PDF...</div>';
preview.classList.remove("hidden");
document.getElementById("labImageAnalyzeBtn").style.display="none";

try{
let buffer=await file.arrayBuffer();
let pdf=await pdfjsLib.getDocument({data:buffer}).promise;
let fullText="";
for(let i=1;i<=pdf.numPages;i++){
let page=await pdf.getPage(i);
let content=await page.getTextContent();
let pageText=content.items.map(item=>item.str).join(" ");
fullText+=pageText+"\n";
}
if(fullText.trim()){
document.getElementById("labTextInput").value=fullText.trim();
document.getElementById("labTextResult").innerHTML='';
document.getElementById("labTextResult").classList.add("hidden");
// Auto-switch to text tab and analyze
document.querySelectorAll(".lab-tab").forEach(t=>t.classList.remove("active"));
document.querySelectorAll(".lab-tab")[0].classList.add("active");
document.getElementById("labImageMode").classList.add("hidden");
document.getElementById("labTextMode").classList.remove("hidden");
preview.innerHTML='<p style="color:#4caf50;text-align:center">✅ تم استخراج النص بنجاح! جاري التحليل...</p>';
analyzeLabText();
}else{
preview.innerHTML='<p style="color:#f44336;text-align:center">❌ لم يتم العثور على نص في هذا PDF</p>';
}
}catch(e){
preview.innerHTML='<p style="color:#f44336;text-align:center">❌ فشل قراءة PDF: '+e.message+'</p>';
}
return;
}

// Image file — read and store
let dataUrl=await new Promise(resolve=>{
let reader=new FileReader();
reader.onload=()=>resolve(reader.result);
reader.readAsDataURL(file);
});
window._labImages.push(dataUrl);
}

// Show preview of all images
if(window._labImages.length>0){
preview.innerHTML=window._labImages.map(url=>`<img src="${url}" alt="تحليل">`).join("");
preview.classList.remove("hidden");
}
}

async function analyzeLabText(){
let text=document.getElementById("labTextInput").value.trim();
if(!text){alert("الرجاء إدخال نتائج الفحص");return;}
let apiKey=localStorage.getItem("labApiKey")||localStorage.getItem("apiKey");
if(!apiKey){
alert("🔑 يرجى إعداد مفتاح API أولاً (⚡ أنقر على ⁝ рядом مع الفحوصات)");
return;
}
let resultEl=document.getElementById("labTextResult");
resultEl.innerHTML='<div class="lab-loading">🔬 جاري التحليل...</div>';
resultEl.classList.remove("hidden");

let endpoint=localStorage.getItem("labApiEndpoint")||localStorage.getItem("apiEndpoint")||"https://api.groq.com/openai/v1/chat/completions";
let model=localStorage.getItem("apiModel")||"llama-3.3-70b-versatile";

let systemPrompt="أنت مساعد تحليل الفحوصات الطبية. حلل نتائج الفحص التالية وأعط:\n1- شرح كل اختبار وما يقيسه\n2- القيم الطبيعية وقيمة المريض\n3- وضع علامة 🔴 على القيم غير الطبيعية و 🟢 على الطبيعية\n4- تفسير عام\n5- تذكير باستشارة الطبيب\n\nأجب بالعربية ثم الفرنسية.";

let userPrompt="حلل نتائج الفحص التالية:\n"+text;

try{
let result=await groqApiRequest(endpoint,apiKey,{
model:model,
messages:[
{role:"system",content:systemPrompt},
{role:"user",content:userPrompt}
],
max_tokens:1500,
temperature:0.3
});
let reply=result.choices?.[0]?.message?.content;
if(reply){
resultEl.innerHTML=formatLabResult(reply);
}else{
resultEl.innerHTML='<p>❌ لم يتم الحصول على رد</p>';
}
}catch(err){
let msg=err.status===0?"فشل الاتصال بالخادم":(err.body?.error?.message||"خطأ "+err.status);
resultEl.innerHTML='<p>❌ '+msg+'</p>';
}
}

async function analyzeLabImage(){
let apiKey=localStorage.getItem("labApiKey")||localStorage.getItem("apiKey");
if(!apiKey){
alert("🔑 يرجى إعداد مفتاح API أولاً (⚡ أنقر على ⁝ рядом مع الفحوصات)");
return;
}
if(!window._labImages||window._labImages.length===0){
alert("الرجاء تحميل صورة أولاً");
return;
}
let endpoint=localStorage.getItem("labApiEndpoint")||localStorage.getItem("apiEndpoint")||"https://api.groq.com/openai/v1/chat/completions";
let resultEl=document.getElementById("labImageResult");
resultEl.innerHTML='<div class="lab-loading">🔬 جاري تحليل '+window._labImages.length+' صورة...</div>';
resultEl.classList.remove("hidden");

let systemPrompt="أنت مساعد تحليل الفحوصات الطبية. حلل صور نتائج الفحص واستخرج:\n1- اسم كل اختبار وقيمته\n2- القيم الطبيعية (إذا كانت موجودة في الصورة)\n3- وضع علامة 🔴 على القيم غير الطبيعية\n4- تفسير عام\n5- تذكير باستشارة الطبيب\n\nأجب بالعربية ثم الفرنسية.";

try{
let visionModels=["meta-llama/llama-4-scout-17b-16e-instruct","llama-3.2-90b-vision-preview","llama-3.2-11b-vision-preview","llava-v1.5-7b-4096-preview"];
let lastErr=null;
for(let model of visionModels){
try{
let content=[
{type:"text",text:"حلل نتائج الفحص الطبية في هذه الصور بالعربية والفرنسية"}
];
for(let img of window._labImages){
content.push({type:"image_url",image_url:{url:img}});
}
let result=await groqApiRequest(endpoint,apiKey,{
model:model,
messages:[
{role:"system",content:systemPrompt},
{role:"user",content}
],
max_tokens:2000,
temperature:0.3
});
let reply=result.choices?.[0]?.message?.content;
if(reply){
resultEl.innerHTML=formatLabResult(reply);
return;
}
}catch(e){lastErr=e;continue;}
}
throw lastErr||new Error("فشلت جميع نماذج الرؤية");
}catch(err){
let msg=err.status===0?"❌ فشل الاتصال بالخادم. تحققي من اتصالك بالإنترنت.":
(err.status===400?"❌ الموديل البصري غير متاح. جربي التحليل بالنص بدلاً من الصورة.":
(err.body?.error?.message||"خطأ "+err.status));
resultEl.innerHTML='<p>'+msg+'</p>';
}
}

function formatLabResult(text){
let html='<div>';

// Split Arabic and French sections
let lines=text.split("\n");
let inList=false;
lines.forEach(line=>{
if(!line.trim()){html+='<br>';return;}
let trimmed=esc(line.trim());

// Headers
if(/^\d[.)]/.test(trimmed) || /^[*-]/.test(trimmed)){
if(!inList){html+='<ul style="padding-right:20px">';inList=true;}
html+=`<li style="margin:6px 0;font-size:13px;line-height:1.6">${trimmed.replace(/^[*-]\s*/,"")}</li>`;
return;
}
if(inList){html+='</ul>';inList=false;}

// Abnormal markers
if(trimmed.includes("🔴")||trimmed.includes("élevé")||trimmed.includes("bas")||trimmed.includes("abnormal")||trimmed.includes("غير طبيعي")){
html+=`<p class="abnormal">${trimmed}</p>`;
return;
}
if(trimmed.includes("🟢")||trimmed.includes("normal")||trimmed.includes("طبيعي")){
html+=`<p class="normal">${trimmed}</p>`;
return;
}

// Warning box
if(trimmed.includes("طبيب")||trimmed.includes("médecin")||trimmed.includes("استشار")||trimmed.includes("consult")){
html+=`<div class="warning-box">${trimmed}</div>`;
return;
}

html+=`<p>${trimmed}</p>`;
});
if(inList) html+='</ul>';

html+='</div>';
return html;
}

function saveLabApiConfig(){
let key=document.getElementById("labApiKey");
let ep=document.getElementById("labApiEndpoint");
let status=document.getElementById("labApiStatus");
if(!key || !ep || !status) return;
let keyVal=key.value.trim();
let epVal=ep.value.trim();
if(keyVal) localStorage.setItem("labApiKey",keyVal);
if(epVal) localStorage.setItem("labApiEndpoint",epVal);
localStorage.setItem("labApiConfigured","true");
// Sync back to chatbot config
if(keyVal) localStorage.setItem("apiKey",keyVal);
if(epVal) localStorage.setItem("apiEndpoint",epVal);
status.textContent="✅ تم الحفظ";
setTimeout(()=>status.textContent="",3000);
}

// Load lab API config inside DOMContentLoaded — see init code

