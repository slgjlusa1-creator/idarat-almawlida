(()=>{'use strict';
const KEY='mawlida_manager_v1';const PERMS=[['view','عرض البيانات'],['add','إضافة البيانات'],['edit','تعديل البيانات'],['delete','حذف البيانات'],['payments','تسجيل التسديدات'],['prices','تعديل الأسعار'],['reports','عرض التقارير'],['staff','إدارة المستخدمين']];
const defaults=()=>({settings:{companyName:'إدارة المولدة',currency:'د.ع'},users:[{id:'u1',name:'المدير العام',username:'admin',password:'admin123',role:'admin',permissions:PERMS.map(x=>x[0])}],generators:[{id:'g1',name:'المولدة الرئيسية',location:'',notes:''}],boards:[{id:'b1',generatorId:'g1',name:'السيطرة الأولى',code:'1'}],subscribers:[],payments:[],logs:[],monthlyCharges:[],billingStartMonth:'2027-01',walletTransfers:[],expenses:[],receiptCounter:0,receiptPrintCounter:0});
const PRINTER_DEFAULTS={
  paperWidth:58,
  fontSize:18,
  titleSize:24,
  amountSize:22,
  marginTop:3,
  marginBottom:3,
  copies:1,
  autoConnect:true,
  reconnect:true,
  connectOnOpen:true
};
let db=load(),user=null,page='dashboard',selectedGenerator='all',selectedSubscriberId=null,printerDevices=[],printerConnected=false,printerConnecting=false,printerAutoConnect=true,pageHistory=[];const $=id=>document.getElementById(id);function load(){try{let d=JSON.parse(localStorage.getItem(KEY))||defaults();d.walletTransfers=d.walletTransfers||[];d.expenses=d.expenses||[];d.monthlyCharges=d.monthlyCharges||[];d.billingStartMonth=d.billingStartMonth||'2027-01';d.receiptCounter=Number(d.receiptCounter||0);d.receiptPrintCounter=Number(d.receiptPrintCounter||0);return d}catch{return defaults()}}function save(){localStorage.setItem(KEY,JSON.stringify(db));$('syncStatus').textContent='● محفوظ محلياً'}function id(){return 'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}function money(n){return Number(n||0).toLocaleString('en-US')+' د.ع'}function toast(t){$('toast').textContent=t;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2400)}function log(action,detail){db.logs.unshift({id:id(),date:new Date().toISOString(),user:user?.name||'النظام',action,detail});db.logs=db.logs.slice(0,500)}function allowed(p){return user&&(user.role==='admin'||user.permissions?.includes(p))}function genName(gid){return db.generators.find(x=>x.id===gid)?.name||'—'}function boardName(bid){return db.boards.find(x=>x.id===bid)?.name||'—'}function activeSubs(){return db.subscribers.filter(s=>selectedGenerator==='all'||s.generatorId===selectedGenerator)}
async function connectSavedPrinter(silent=true){
if(!printerAutoConnect||printerConnected||printerConnecting)return;
const address=db.settings?.printerAddress;
const bt=window.BluetoothPrinter;
if(!address||!bt)return;
printerConnecting=true;
try{
await bt.connect({address});
printerConnected=true;
if(page==='printer')render();
}catch(err){
printerConnected=false;
if(!silent)toast('تعذر الاتصال بالطابعة: '+(err?.message||err));
}finally{printerConnecting=false}
}
function showApp(){page='dashboard';pageHistory=[];ensureMonthlyCharges();save(); $('login').classList.add('hidden');$('app').classList.remove('hidden');$('userInfo').innerHTML=`<b>${esc(user.name)}</b><small>${user.role==='admin'?'مدير عام':'محاسب / مستخدم'}</small>`;printerAutoConnect=true;render();connectSavedPrinter(true)}
$('loginBtn').onclick=()=>{const u=db.users.find(x=>x.username===$('loginUser').value.trim()&&x.password===$('loginPass').value);if(!u){$('loginError').textContent='اسم المستخدم أو كلمة المرور غير صحيحة';return}user=u;$('loginError').textContent='';showApp()};$('loginPass').addEventListener('keydown',e=>{if(e.key==='Enter')$('loginBtn').click()});$('logoutBtn').onclick=()=>{user=null;$('app').classList.add('hidden');$('login').classList.remove('hidden')};$('menuBtn').onclick=()=>$('app').querySelector('.sidebar').classList.toggle('open');$('nav').onclick=e=>{const back=e.target.closest('[data-nav-back]');if(back){goBack();return}const b=e.target.closest('[data-page]');if(!b)return;if(b.dataset.page!==page){pageHistory.push(page);page=b.dataset.page;}$('app').querySelector('.sidebar').classList.remove('open');render()};$('profileBtn').onclick=()=>navigateTo('staff');
function title(t,sub,btn=''){return `<div class="page-head"><div><h2>${t}</h2><p>${sub||''}</p></div><div class="actions">${btn}</div></div>`}function btn(text,fn,cls='primary'){return `<button class="${cls}" data-action="${fn}">${text}</button>`}function stat(label,value,icon,small=''){return `<div class="stat"><div class="stat-top"><span>${label}</span><span class="stat-icon">${icon}</span></div><strong>${value}</strong><small>${small}</small></div>`}function table(headers,rows,empty='لا توجد بيانات حتى الآن'){
const labels=headers.map(h=>String(h).replace(/<[^>]*>/g,'').trim());
const labeledRows=rows?rows.replace(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi,row=>{
let cell=0;
return row.replace(/<td\b([^>]*)>/gi,(tag,attrs)=>{
const span=Number((attrs.match(/\bcolspan\s*=\s*["']?(\d+)/i)||[])[1]||1);
const label=span>1?'':labels[cell]||'';
cell+=span;
return label?'<td'+attrs+' data-label="'+esc(label)+'">':tag;
});
}):'';
const head=headers.map(h=>'<th>'+h+'</th>').join('');
const body=labeledRows||'<tr><td colspan="'+headers.length+'" class="empty"><b>'+empty+'</b>ابدأ بإضافة البيانات</td></tr>';
return '<div class="table-wrap"><table><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}function actionBtns(type,x){return `<div class="row-actions">${allowed('edit')?`<button class="mini" data-action="edit-${type}" data-id="${x.id}">${type==="subscriber"?"✏️ ":""}تعديل</button>`:''}${allowed('delete')&&(type!=='subscriber'||user?.role==='admin')?`<button class="mini" data-action="delete-${type}" data-id="${x.id}">${type==="subscriber"?"🗑️ ":""}حذف</button>`:''}</div>`}
function navigateTo(next){if(!next||next===page)return;pageHistory.push(page);page=next;render()}function goBack(){
  if(page==='dashboard')return;
  page=pageHistory.pop()||'dashboard';
  render();
}function render(){
const backBtn=document.querySelector('#nav [data-nav-back]');
if(backBtn)backBtn.classList.toggle('hidden',page==='dashboard');
const names={controls:'السيطرات',management:'الإدارة والضبط',dashboard:'الرئيسية',generators:'إدارة المولدات',boards:'إدارة السيطرات',subscribers:'المشتركون',payments:'التسديدات',staff:'المستخدمون والصلاحيات',reports:'الإحصائيات',expenses:'المصروفات',settings:'الإعدادات والمزامنة',wallet:'المحفظة',printer:'الطابعة الحرارية PT_210','subscriber-details':'تفاصيل المشترك'};$('pageTitle').textContent=names[page];$('activeGeneratorLabel').textContent=selectedGenerator==='all'?'كل المولدات':genName(selectedGenerator);document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===page));if(page!=='staff'&&!allowed('view')){$('page').innerHTML='<div class="panel">ليس لديك صلاحية عرض هذه الصفحة.</div>';return}const map={controls:controlsPage,management:managementPage,dashboard:dashboardPage,generators:generatorsPage,boards:boardsPage,subscribers:subscribersPage,payments:paymentsPage,staff:staffPage,reports:reportsPage,settings:settingsPage,wallet:walletPage,expenses:expensesPage,printer:printerPage,'subscriber-details':subscriberDetailsPage};$('page').innerHTML=map[page]();}
function controlsPage(){
return title('السيطرات','إدارة السيطرات والمشتركين والتسديدات')+
'<div class="quick-grid">'+
'<button class="quick" data-page-jump="boards"><b>السيطرات</b><small>'+db.boards.length+' سيطرة</small></button>'+
'<button class="quick" data-page-jump="subscribers"><b>المشتركون</b><small>'+db.subscribers.length+' مشترك</small></button>'+
'<button class="quick" data-page-jump="payments"><b>التسديدات</b><small>'+db.payments.length+' عملية</small></button></div>';
}
function managementPage(){
return title('الإدارة والضبط','إدارة المولدات والمستخدمين والمحافظ والإعدادات')+
'<div class="quick-grid">'+
'<button class="quick" data-page-jump="generators"><b>المولدات</b><small>إدارة المولدات</small></button>'+
'<button class="quick" data-page-jump="staff"><b>المحاسبون والمستخدمون</b><small>الحسابات والصلاحيات</small></button>'+
'<button class="quick" data-page-jump="wallet"><b>المحافظ</b><small>محافظ المحاسبين والإدارة</small></button>'+
'<button class="quick" data-page-jump="printer"><b>الطابعة الحرارية PT_210</b><small>اختيار واتصال واختبار الطباعة</small></button><button class="quick" data-page-jump="settings"><b>الإعدادات</b><small>النسخ الاحتياطي والمزامنة</small></button></div>'+
'<div class="notice">الطابعة الحرارية PT_210: سيُجهّز اتصال البلوتوث المباشر واختباره.</div>';
}

function printerPage(){
 const selected=db.settings.printerAddress||'';
 const name=db.settings.printerName||'PT_210';
 const ps={...PRINTER_DEFAULTS,...(db.settings.printerOptions||{})};
 const option=(label,key)=>'<label class="printer-option"><span>'+label+'</span><input type="checkbox" data-printer-option="'+key+'" '+(ps[key]?'checked':'')+'></label>';
 const number=(label,key,min,max)=>'<label class="printer-option"><span>'+label+'</span><input type="number" min="'+min+'" max="'+max+'" value="'+ps[key]+'" data-printer-option="'+key+'"></label>';
 return title('إدارة الطابعة','إعدادات الاتصال والطباعة')+
 '<div class="printer-page">'+
 '<div class="printer-card" id="printer-main-card">'+
 '<div class="printer-heading">🖨️ '+esc(name)+'</div>'+
 '<p>طابعة حرارية بلوتوث</p>'+
 '<span class="printer-status '+(printerConnected?'':'offline')+'">'+(printerConnected?'● متصلة':'● غير متصلة')+'</span>'+
 '<p><small>عنوان الطابعة: '+esc(selected||'لم يتم الاختيار')+'</small></p>'+
 '<div class="printer-actions">'+
 '<button class="printer-btn" data-action="printer-disconnect">قطع الاتصال</button>'+
 '<button class="printer-btn" data-action="printer-test">اختبار الطباعة</button>'+
 '<button class="printer-btn" data-action="printer-preview">معاينة الوصل</button>'+
 '<button class="printer-btn" data-action="printer-settings">إعدادات الطباعة</button>'+
 '</div></div>'+
 '<div class="printer-card"><div class="printer-heading">🔗 الاتصال التلقائي</div>'+
 option('الاتصال التلقائي بالطابعة','autoConnect')+
 option('إعادة الاتصال عند الانقطاع','reconnect')+
 option('الاتصال عند فتح التطبيق','connectOnOpen')+
 '</div>'+
 '<div class="printer-card" id="printer-settings-card"><div class="printer-heading">⚙️ إعدادات الطباعة</div>'+
 number('حجم الخط','fontSize',10,40)+
 number('حجم عنوان الوصل','titleSize',12,48)+
 number('حجم المبلغ والأرقام','amountSize',12,48)+
 '<label class="printer-option"><span>عرض الورق</span><select data-printer-option="paperWidth"><option value="58" '+(ps.paperWidth==58?'selected':'')+'>58 ملم</option><option value="80" '+(ps.paperWidth==80?'selected':'')+'>80 ملم</option></select></label>'+
 number('الهامش العلوي','marginTop',0,30)+
 number('الهامش السفلي','marginBottom',0,30)+
 number('عدد النسخ','copies',1,5)+
 '<button class="printer-btn" data-action="printer-save-options">💾 حفظ الإعدادات</button>'+
 '</div>'+
 '<div class="printer-card"><div class="printer-heading">ᛒ الأجهزة المقترنة</div>'+
 '<button class="printer-btn" data-action="printer-refresh">تحديث الأجهزة</button>'+
 (printerDevices.length?printerDevices.map(d=>
 '<div class="printer-device '+(selected===d.address?'selected':'')+'"><b>'+esc(d.name||'جهاز بلوتوث')+'</b><small>'+esc(d.address)+'</small><button class="printer-btn" data-action="printer-connect" data-address="'+esc(d.address)+'">اتصال</button></div>'
 ).join(''):'<p>اضغط تحديث لعرض الأجهزة المقترنة.</p>')+
 '</div></div>';
}
function dashboardPage(){return `<div class="home-section-title">أقسام إدارة المولدة</div>
<div class="home-grid">
<button class="home-tile" data-page-jump="generators"><span class="home-icon">⚡</span><b>المولدات</b><small>${db.generators.length} مولدة مسجلة</small></button>
<button class="home-tile" data-page-jump="boards"><span class="home-icon">🎛️</span><b>السيطرات</b><small>${db.boards.length} سيطرة مسجلة</small></button>
<button class="home-tile" data-page-jump="subscribers"><span class="home-icon">👥</span><b>المشتركون</b><small>${db.subscribers.length} مشترك</small></button>
<button class="home-tile" data-page-jump="payments"><span class="home-icon">💳</span><b>التسديدات</b><small>الدفعات والوصولات</small></button>
<button class="home-tile" data-page-jump="wallet"><span class="home-icon">💰</span><b>المحفظة</b><small>حسابات المحاسبين والإدارة</small></button>
<button class="home-tile" data-page-jump="expenses"><span class="home-icon">🧾</span><b>المصروفات</b><small>تسجيل ومتابعة المصاريف</small></button>
<button class="home-tile" data-page-jump="reports"><span class="home-icon">📊</span><b>الإحصائيات</b><small>تقارير حركة المولدات</small></button>
<button class="home-tile" data-page-jump="printer"><span class="home-icon">🖨️</span><b>الطابعة الحرارية</b><small>اتصال وطباعة الوصولات</small></button>
<button class="home-tile" data-page-jump="settings"><span class="home-icon">⚙️</span><b>الإعدادات</b><small>النسخ الاحتياطي والمزامنة</small></button>
<button class="home-tile" data-page-jump="staff"><span class="home-icon">🛡️</span><b>المستخدمون</b><small>الحسابات والصلاحيات</small></button>
</div>`}
function walletCollections(uid){return db.payments.filter(p=>!p.cancelledAt&&(p.accountantId===uid||(!p.accountantId&&db.users.some(u=>u.id===uid&&u.name===p.by)))).reduce((n,p)=>n+Number(p.amount||0),0)}function walletTransfersOut(uid){return db.walletTransfers.filter(t=>t.accountantId===uid).reduce((n,t)=>n+Number(t.amount||0),0)}function walletBalance(uid){return walletCollections(uid)-walletTransfersOut(uid)}function managementWallet(){return db.walletTransfers.reduce((n,t)=>n+Number(t.amount||0),0)}
function monthKey(d=new Date()){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}
function monthNumber(key){let [y,m]=key.split('-').map(Number);return y*12+m-1}
function monthFromNumber(n){return Math.floor(n/12)+'-'+String(n%12+1).padStart(2,'0')}
function nextMonthKey(d=new Date()){return monthFromNumber(monthNumber(monthKey(d))+1)}
function rateForMonth(gen,type,month){if(!gen)return 0;
 const history=(gen.monthlyRateHistory||[]).filter(x=>x.effectiveMonth<=month).sort((a,b)=>a.effectiveMonth.localeCompare(b.effectiveMonth));
 if(history.length)return Number(history[history.length-1].rates?.[type]||0);
 return Number(gen.monthlyRates?.[type]||0);
}
function ensureMonthlyCharges(){
 db.monthlyCharges=db.monthlyCharges||[];
 db.billingStartMonth=db.billingStartMonth||'2027-01';
 const current=monthKey();
 for(const s of db.subscribers){
  const subscriberStart=s.billingStartMonth||db.billingStartMonth;
  const startMonth=s.billingStartImmediate?subscriberStart:(monthNumber(subscriberStart)<monthNumber(db.billingStartMonth)?db.billingStartMonth:subscriberStart);
  for(let n=monthNumber(startMonth);n<=monthNumber(current);n++){
   const month=monthFromNumber(n);
   const statusHistory=(s.statusHistory||[]).filter(x=>x.effectiveMonth<=month).sort((a,b)=>a.effectiveMonth.localeCompare(b.effectiveMonth));
   const status=statusHistory.length?statusHistory[statusHistory.length-1].status:(s.status||'active');
   if(status==='suspended')continue;
   if(db.monthlyCharges.some(c=>c.subscriberId===s.id&&c.month===month))continue;
   const configHistory=(s.subscriptionHistory||[]).filter(x=>x.effectiveMonth<=month).sort((a,b)=>a.effectiveMonth.localeCompare(b.effectiveMonth));
   const config=configHistory.length?configHistory[configHistory.length-1]:s;
   const generatorId=config.generatorId||s.generatorId;
   const gen=db.generators.find(g=>g.id===generatorId);
   if(!gen)continue;
   const type=['normal','gold','direct'].includes(config.subscriptionType)?config.subscriptionType:'normal';
   const rate=rateForMonth(gen,type,month);
   if(rate<=0)continue;
   const amps=Number(config.amps||0);
   if(amps<=0)continue;
   db.monthlyCharges.push({id:id(),subscriberId:s.id,generatorId,month,subscriptionType:type,amps,ratePerAmp:rate,amount:amps*rate,createdAt:new Date().toISOString()});
  }
 }
}
function balance(s){
 const charges=(db.monthlyCharges||[]).filter(c=>c.subscriberId===s.id).reduce((n,c)=>n+Number(c.amount||0),0);
 const paid=db.payments.filter(p=>p.subscriberId===s.id&&!p.cancelledAt).reduce((n,p)=>n+Number(p.amount||0),0);
 return Math.max(0,Number(s.billingOpeningBalance??s.previousDebt??0)+charges-paid);
}

function setGeneratorCapacity(){
 if(user?.role!=='admin'){
  toast('تحديد السعة للمدير فقط');
  return;
 }
 if(!db.generators.length){
  toast('أضف مولدة أولاً');
  return;
 }
 const options=db.generators.map(g=>
  '<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>'
 ).join('');
 modal('السعة الكلية للأمبيرات',
  '<label class="field">اختر المولدة<select name="generatorId">'+options+'</select></label>'+
  '<label class="field">السعة الكلية بالأمبير<input name="capacityAmps" type="number" min="1" step="0.5" required></label>',
  'حفظ السعة'
 );
 const form=$('editForm');
 const select=form.elements.generatorId;
 const input=form.elements.capacityAmps;
 function updateValue(){
  const g=db.generators.find(x=>x.id===select.value);
  input.value=g?.capacityAmps??'';
 }
 select.addEventListener('change',updateValue);
 updateValue();
 form.onsubmit=e=>{
  e.preventDefault();
  const g=db.generators.find(x=>x.id===select.value);
  const value=Number(input.value);
  if(!g||!Number.isFinite(value)||value<=0){
   toast('أدخل سعة صحيحة');
   return;
  }
  g.capacityAmps=value;
  log('تحديد السعة',g.name+' - '+value+' أمبير');
  save();
  closeModal();
  render();
  toast('تم حفظ السعة بنجاح');
 };
}

function generatorsPage(){let rows=db.generators.map(g=>`<tr><td>${esc(g.name)}</td><td>${esc(g.location||'—')}</td><td>${db.boards.filter(b=>b.generatorId===g.id).length}</td><td>${db.subscribers.filter(s=>s.generatorId===g.id).length}</td><td>${esc(g.notes||'—')}</td><td>${actionBtns('generator',g)}</td></tr>`).join('');return `${title('المولدات','إضافة عدة مولدات وتعديل أسمائها ومواقعها',allowed('add')?btn('+ إضافة مولدة','add-generator')+btn('⚡ السعة الكلية للأمبيرات','set-generator-capacity','secondary capacity-btn'): '')}<div class="panel">${table(['اسم المولدة','الموقع','عدد السيطرات','عدد المشتركين','ملاحظات','الإجراءات'],rows)}</div>`}
function boardsPage(){let rows=db.boards.map(b=>`<tr><td>${esc(b.name)}</td><td>${genName(b.generatorId)}</td><td>${esc(b.code||'—')}</td><td>${db.subscribers.filter(s=>s.boardId===b.id).length}</td><td>${actionBtns('board',b)}</td></tr>`).join('');return `${title('السيطرات','كل مولدة يمكن أن تحتوي على عدة سيطرات وقوائم مستقلة',allowed('add')?btn('+ إضافة سيطرة','add-board'): '')}<div class="panel">${table(['اسم السيطرة','المولدة التابعة','الرقم','عدد المشتركين','الإجراءات'],rows)}</div>`}

function subscriberDetailsPage(){
 const s=db.subscribers.find(x=>x.id===selectedSubscriberId);
 if(!s)return title('تفاصيل المشترك','المشترك غير موجود',btn('رجوع','page-back','secondary'));
 const charges=(db.monthlyCharges||[]).filter(c=>c.subscriberId===s.id).sort((a,b)=>b.month.localeCompare(a.month));
 const payments=db.payments.filter(p=>p.subscriberId===s.id).slice().sort((a,b)=>new Date(b.date)-new Date(a.date));
 const totalCharges=charges.reduce((n,c)=>n+Number(c.amount||0),0);
 const totalPaid=payments.filter(p=>!p.cancelledAt).reduce((n,p)=>n+Number(p.amount||0),0);
 const due=balance(s);
 const type=s.subscriptionType==='gold'?'ذهبي':s.subscriptionType==='direct'?'مباشر':'عادي';
 const status=s.status==='suspended'?'معلّق':'نشط';
 const chargeRows=charges.map(c=>`<tr><td>${esc(c.month)}</td><td>${Number(c.amps||0)} A</td><td>${money(c.ratePerAmp)}</td><td>${c.subscriptionType==='gold'?'ذهبي':c.subscriptionType==='direct'?'مباشر':'عادي'}</td><td><b>${money(c.amount)}</b></td></tr>`).join('');
 const paymentRows=payments.map(p=>`<tr><td>${new Date(p.date).toLocaleDateString('en-GB')}</td><td>${money(p.amount)}</td><td>${esc(p.method||'نقداً')}</td><td>${esc(p.receiptNo||'—')}</td><td>${p.cancelledAt?'<span class="status-pill suspended">ملغى</span>':'<span class="status-pill paid">ساري</span>'}</td></tr>`).join('');
 return title('تفاصيل المشترك',esc(s.name),btn('رجوع','page-back','secondary'))+
 '<div class="panel subscriber-profile"><h3>معلومات المشترك</h3><div class="subscriber-info-grid">'+
 '<div><small>اسم المشترك</small><b>'+esc(s.name)+'</b></div>'+
 '<div><small>رقم الجوزة</small><b>'+esc(s.code||'—')+'</b></div>'+
 '<div><small>رقم الهاتف</small><b>'+esc(s.phone||'—')+'</b></div>'+
 '<div><small>المولدة</small><b>'+esc(genName(s.generatorId))+'</b></div>'+
 '<div><small>السيطرة</small><b>'+esc(boardName(s.boardId))+'</b></div>'+
 '<div><small>نوع الاشتراك</small><b>'+type+'</b></div>'+
 '<div><small>الأمبيرات</small><b>'+Number(s.amps||0)+' A</b></div>'+
 '<div><small>الحالة</small><b>'+status+'</b></div>'+
 '</div></div>'+
 '<div class="stats subscriber-stats">'+
 stat('إجمالي الاستحقاقات',money(totalCharges),'◷')+
 stat('المقبوضات الصحيحة',money(totalPaid),'د.ع')+
 stat('الرصيد المتبقي',money(due),'ϟ')+
 '</div>'+
 '<div class="panel"><div class="panel-head"><h3>سجل الاستحقاقات الشهرية</h3></div>'+
 table(['الشهر','الأمبيرات','سعر الأمبير','نوع الاشتراك','الاستحقاق'],chargeRows,'لا توجد استحقاقات مسجلة')+'</div>'+
 '<div class="panel"><div class="panel-head"><h3>سجل التسديدات والوصولات</h3>'+
 (allowed('payments')&&due>0?'<button class="mini payment-btn" data-action="pay" data-id="'+s.id+'"><span class="payment-icon">🖨️</span> تسديد وطباعة</button>':'')+
 '</div>'+table(['التاريخ','المبلغ','طريقة الدفع','رقم الوصل','الحالة'],paymentRows,'لا توجد تسديدات مسجلة')+'</div>';
}

function subscribersPage(){let list=activeSubs(),q=$('subSearch')?.value?.toLowerCase()||'';list=list.filter(s=>(s.name+' '+(s.phone||'')+' '+(s.code||'')).toLowerCase().includes(q));let rows=list.map(s=>`<tr><td>${esc(s.code||'—')}</td><td><button class="subscriber-name ${s.status==='suspended'?'name-suspended':balance(s)<=0?'name-paid':'name-debt'} subscriber-detail-link" data-action="subscriber-details" data-id="${s.id}"><b>${esc(s.name)}</b></button><span class="subscription-type type-${['normal','gold','direct'].includes(s.subscriptionType)?s.subscriptionType:'normal'}">${s.subscriptionType==='gold'?'ذهبي':s.subscriptionType==='direct'?'مباشر':'عادي'}</span></td><td>${esc(s.phone||'—')}</td><td>${genName(s.generatorId)}</td><td>${boardName(s.boardId)}</td><td>${s.amps} A</td><td>${money(Number(s.amps||0)*rateForMonth(db.generators.find(g=>g.id===s.generatorId),['normal','gold','direct'].includes(s.subscriptionType)?s.subscriptionType:'normal',monthKey()))}</td><td>${money(balance(s))}</td><td>${s.status==='suspended'?'<span class="status-pill suspended">معلّق</span>':balance(s)<=0?'<span class="status-pill paid">مسدد</span>':'<span class="status-pill debt">مستحق</span>'}</td><td><div class="row-actions">${allowed('payments')?`<button class="mini payment-btn" data-action="pay" data-id="${s.id}"><span class="payment-icon">🖨️</span> تسديد وطباعة</button>`:''}${actionBtns('subscriber',s)}</div></td></tr>`).join('');return `${title('المشتركون','إدارة أسماء المشتركين وأرقام الجوزات والأمبيرات',allowed('add')?btn('+ إضافة مشترك','add-subscriber'): '')}<div class="panel subscribers-panel"><div class="filters"><input id="subSearch" placeholder="بحث بالاسم أو الهاتف أو رقم الجوزة" value="${esc(q)}"><select id="subGen"><option value="all">كل المولدات</option>${db.generators.map(g=>`<option value="${g.id}" ${selectedGenerator===g.id?'selected':''}>${esc(g.name)}</option>`).join('')}</select></div>${table(['رقم الجوزة','اسم المشترك','الهاتف','المولدة','السيطرة','الأمبير','الاشتراك الشهري','المتبقي','الحالة','الإجراءات'],rows)}</div>`}

function openSubscriptionRate(type){
 if(user?.role!=='admin'){toast('إدارة التسعيرات للمدير فقط');return}
 const names={normal:'الاشتراك العادي',gold:'الاشتراك الذهبي',direct:'الخط المباشر'};
 const gen=db.generators[0];
 if(!gen){toast('أضف المولدة أولاً');return}
 const firstMonth=db.billingStartMonth||'2027-01';
 const next=nextMonthKey();
 const effectiveMonth=monthNumber(next)<monthNumber(firstMonth)?firstMonth:next;
 const current=rateForMonth(gen,type,effectiveMonth);
 const body=field('سعر الأمبير الواحد (دينار)','rate',current||'','number','min="0" step="1" required')+
  '<p class="notice">تطبيق السعر الجديد ابتداءً من '+effectiveMonth+'</p>'+
  (current>0?'<button type="button" class="soft-btn" id="deleteSubscriptionRateBtn">حذف التسعيرة</button>':'');
 modal(names[type],body,current>0?'تعديل السعر':'حفظ السعر');
 if(current>0){
  $('deleteSubscriptionRateBtn').onclick=()=>deleteSubscriptionRate(type);
 }
 $('editForm').onsubmit=e=>{
  e.preventDefault();
  const rate=Number(formData(e).rate);
  if(!Number.isFinite(rate)||rate<=0){toast('أدخل سعراً صحيحاً أكبر من صفر');return}
  const history=[...(gen.monthlyRateHistory||[])];
  const existing=history.find(x=>x.effectiveMonth===effectiveMonth);
  const previous=existing?.rates||history.filter(x=>x.effectiveMonth<effectiveMonth).sort((a,b)=>a.effectiveMonth.localeCompare(b.effectiveMonth)).slice(-1)[0]?.rates||gen.monthlyRates||{};
  const rates={normal:Number(previous.normal||0),gold:Number(previous.gold||0),direct:Number(previous.direct||0)};
  rates[type]=rate;
  const entry={effectiveMonth,rates};
  const index=history.findIndex(x=>x.effectiveMonth===effectiveMonth);
  if(index>=0)history[index]=entry;else history.push(entry);
  gen.monthlyRates={...rates};
  gen.monthlyRateHistory=history;
  log('تسعيرة',names[type]+' — '+money(rate)+' للأمبير، يبدأ '+effectiveMonth);
  save();closeModal();render();toast('تم حفظ السعر ابتداءً من '+effectiveMonth);
 };
}
function deleteSubscriptionRate(type){
 if(user?.role!=='admin')return;
 const gen=db.generators[0];
 if(!gen)return;
 const names={normal:'الاشتراك العادي',gold:'الاشتراك الذهبي',direct:'الخط المباشر'};
 if(!confirm('هل تريد إلغاء '+names[type]+' ابتداءً من الشهر القادم؟ لن تتأثر الاستحقاقات السابقة.'))return;
 const firstMonth=db.billingStartMonth||'2027-01';
 const next=nextMonthKey();
 const effectiveMonth=monthNumber(next)<monthNumber(firstMonth)?firstMonth:next;
 const history=[...(gen.monthlyRateHistory||[])];
 const existing=history.find(x=>x.effectiveMonth===effectiveMonth);
 const previous=existing?.rates||history.filter(x=>x.effectiveMonth<effectiveMonth).sort((a,b)=>a.effectiveMonth.localeCompare(b.effectiveMonth)).slice(-1)[0]?.rates||gen.monthlyRates||{};
 const rates={normal:Number(previous.normal||0),gold:Number(previous.gold||0),direct:Number(previous.direct||0)};
 rates[type]=0;
 const entry={effectiveMonth,rates};
 const index=history.findIndex(x=>x.effectiveMonth===effectiveMonth);
 if(index>=0)history[index]=entry;else history.push(entry);
 gen.monthlyRates={...rates};
 gen.monthlyRateHistory=history;
 log('إلغاء تسعيرة',names[type]+' — يبدأ '+effectiveMonth);
 save();closeModal();render();toast('تم إلغاء التسعيرة للمستقبل');
}

function paymentsPage(){
const gen=db.generators[0];
const firstMonth=db.billingStartMonth||'2027-01';
const next=nextMonthKey();
const effectiveMonth=monthNumber(next)<monthNumber(firstMonth)?firstMonth:next;
const types=[['normal','الاشتراك العادي','♙'],['gold','الاشتراك الذهبي','★'],['direct','الخط المباشر','ϟ']];
const pricingCards='<div class="pricing-cards">'+types.map(([type,name,icon])=>{
 const rate=gen?rateForMonth(gen,type,effectiveMonth):0;
 const content='<span class="pricing-icon">'+icon+'</span><strong>'+name+'</strong><b class="pricing-price">'+money(rate)+'</b><small>سعر الأمبير الواحد</small><small>يبدأ من '+effectiveMonth+'</small>';
 return user?.role==='admin'?'<button type="button" class="pricing-card" data-action="subscription-rate" data-rate-type="'+type+'">'+content+'</button>':'<div class="pricing-card">'+content+'</div>';
}).join('')+'</div>';
let rows=db.payments.slice().reverse().map(p=>{let s=db.subscribers.find(x=>x.id===p.subscriberId);return `<tr><td>${new Date(p.date).toLocaleDateString('en-GB')}</td><td>${esc(p.receiptNo||'—')}</td><td>${esc(s?.name||'مشترك محذوف')}</td><td>${money(p.amount)}</td><td>${esc(p.method||'نقداً')}</td><td>${esc(p.note||'—')}</td><td>${esc(p.by||'')}</td><td>${p.cancelledAt?`<span class="status-pill suspended">ملغى</span><small> ${new Date(p.cancelledAt).toLocaleDateString('en-GB')} — ${esc(p.cancelledBy||'')}</small>`:allowed('payments')?`<button class="mini" data-action="cancel-payment" data-id="${p.id}">إلغاء الوصل</button>`:'<span class="status-pill paid">ساري</span>'}</td></tr>`}).join('');return `${title('التسديدات','سجل الدفعات والوصولات الملغاة') }${pricingCards}<div class="panel">${table(['التاريخ','رقم الوصل','المشترك','المبلغ','طريقة الدفع','ملاحظات','المحاسب','حالة الوصل / الإجراء'],rows)}</div>`}
function staffPage(){if(user.role!=='admin'&&!allowed('staff'))return '<div class="panel">ليس لديك صلاحية إدارة المستخدمين.</div>';let rows=db.users.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.username)}</td><td>${u.role==='admin'?'<span class="tag">مدير عام</span>':'<span class="tag warn">محاسب</span>'}</td><td>${u.role==='admin'?'كامل الصلاحيات':(u.permissions||[]).length+' صلاحية'}</td><td>${u.id==='u1'?`<div class="row-actions"><button class="mini" data-action="edit-user" data-id="${u.id}">تعديل</button></div>`:actionBtns('user',u)}</td></tr>`).join('');return `${title('المستخدمون والصلاحيات','أنشئ حساباً لكل محاسب وحدد ما يمكنه عرضه أو تعديله',user.role==='admin'?btn('+ إضافة مستخدم','add-user'):'')}<div class="panel">${table(['الاسم','اسم الدخول','الدور','الصلاحيات','الإجراءات'],rows)}</div><div class="notice">تنبيه أمني: هذه النسخة التجريبية تحفظ حسابات الدخول محلياً على الجهاز. قبل استخدامها الفعلي على عدة هواتف يجب تفعيل تسجيل دخول آمن وصلاحيات على الخادم السحابي.</div>`}
function reportPercent(value,total){
 const a=Number(value);
 const b=Number(total);
 if(!Number.isFinite(a)||!Number.isFinite(b)||b<=0)return null;
 return Math.max(0,Math.min(100,a/b*100));
}
function generatorOccupancy(g){
 const used=db.subscribers
  .filter(s=>s.generatorId===g.id)
  .reduce((n,s)=>n+Number(s.amps||0),0);
 const capacity=Number(g.capacityAmps||0);
 return {
  used,
  capacity,
  percent:reportPercent(used,capacity)
 };
}
function reportDonut(label,percent,color,detail){
 const valid=percent!==null&&Number.isFinite(percent);
 const value=valid?percent:0;
 return '<button type="button" class="report-donut-card" data-report-detail="'+esc(detail)+'">'+
  '<span class="report-donut" style="--report-percent:'+value+';--report-color:'+color+'">'+
  '<b>'+(valid?value.toFixed(1)+'%':'—')+'</b></span>'+
  '<strong>'+esc(label)+'</strong>'+
  '<small>'+esc(detail)+'</small></button>';
}
let reportGeneratorId='all';
function reportOverview(){
 const total=db.subscribers.length;
 const amps=db.subscribers.reduce((n,s)=>n+Number(s.amps||0),0);
 const paid=db.payments.filter(p=>!p.cancelledAt).reduce((n,p)=>n+Number(p.amount||0),0);
 const debt=db.subscribers.reduce((n,s)=>n+balance(s),0);
 const expenses=db.expenses.reduce((n,x)=>n+Number(x.amount||0),0);
 const net=paid-expenses;
 return {total,amps,paid,debt,expenses,net};
}
function reportGeneratorSelect(){
 const options=db.generators.map(g=>
  '<option value="'+esc(g.id)+'" '+(reportGeneratorId===g.id?'selected':'')+'>'+esc(g.name)+'</option>'
 ).join('');
 return '<div class="panel report-generator-filter">'+
  '<label class="field">اختر المولدة'+
  '<select id="reportGeneratorSelect">'+
  '<option value="all">كل المولدات</option>'+options+
  '</select></label></div>';
}
function reportSubscribers(){
 return db.subscribers.filter(s=>
  reportGeneratorId==='all'||
  s.generatorId===reportGeneratorId
 );
}
function reportOccupancy(){
 const gens=db.generators.filter(g=>
  reportGeneratorId==='all'||g.id===reportGeneratorId
 );
 if(!gens.length)return null;
 const values=gens.map(g=>generatorOccupancy(g));
 if(values.some(v=>!Number.isFinite(v.capacity)||v.capacity<=0))return null;
 const used=values.reduce((n,v)=>n+v.used,0);
 const capacity=values.reduce((n,v)=>n+v.capacity,0);
 return reportPercent(used,capacity);
}
function reportOccupancyDetail(){
 const gens=db.generators.filter(g=>
  reportGeneratorId==='all'||g.id===reportGeneratorId
 );
 const used=gens.reduce((n,g)=>n+
  db.subscribers.filter(s=>s.generatorId===g.id)
  .reduce((a,s)=>a+Number(s.amps||0),0),0);
 const capacity=gens.reduce((n,g)=>n+Number(g.capacityAmps||0),0);
 if(!gens.length||gens.some(g=>!(Number(g.capacityAmps)>0)))
  return 'السعة الكلية غير محددة';
 return 'المستخدمة: '+used+' أمبير، السعة: '+capacity+
  ' أمبير، المتبقية: '+Math.max(0,capacity-used)+' أمبير';
}
function reportMainCharts(paid,debt){
 const occupancy=reportOccupancy();
 const collection=reportPercent(paid,paid+debt);
 return '<div class="panel report-main-charts">'+
  '<h3>الرسوم المئوية الرئيسية</h3>'+
  '<div class="report-donuts">'+
  reportDonut('نسبة الإشغال',occupancy,'#1689df',reportOccupancyDetail())+
  reportDonut('نسبة التحصيل',collection,'#19aa88','المقبوضات: '+money(paid)+'، المستحقات: '+money(debt))+
  '</div></div>';
}
function reportExpenseRatios(paid){
 if(reportGeneratorId!=='all')return null;
 const expenses=db.expenses.reduce(
  (n,x)=>n+Number(x.amount||0),0
 );
 if(!Number.isFinite(expenses)||expenses<0)return null;
 if(!Number.isFinite(paid)||paid<=0)return null;
 return {
  expenses,
  net:paid-expenses,
  expensePercent:reportPercent(expenses,paid),
  netPercent:reportPercent(Math.max(0,paid-expenses),paid)
 };
}
function reportBar(label,percent,color,detail){
 const valid=percent!==null&&Number.isFinite(percent);
 const value=valid?percent:0;
 return '<button type="button" class="report-bar-card" data-report-detail="'+esc(detail)+'">'+
  '<span class="report-bar-head"><b>'+esc(label)+'</b><strong>'+(valid?value.toFixed(1)+'%':'—')+'</strong></span>'+
  '<span class="report-bar-track"><span class="report-bar-fill" style="width:'+value+'%;background:'+color+'"></span></span>'+
  '</button>';
}
function reportFinancialBars(paid){
 const ratios=reportExpenseRatios(paid);
 if(!ratios){
  return '<div class="panel"><h3>المصروفات والصافي</h3><p class="muted">النسب غير متاحة لهذا الاختيار.</p></div>';
 }
 return '<div class="panel report-financial-bars">'+
  '<h3>المصروفات وصافي المقبوضات</h3>'+
  reportBar('نسبة المصروفات',ratios.expensePercent,'#f59e0b','إجمالي المصروفات: '+money(ratios.expenses))+
  reportBar('نسبة الصافي',ratios.netPercent,'#15966a','صافي المقبوضات: '+money(ratios.net))+
  '</div>';
}
function reportSummaryCards(total,amps,paid,debt){
 const ratios=reportExpenseRatios(paid);
 return '<div class="stats report-summary-grid">'+
  stat('المشتركون',total,'👥')+
  stat('الأمبيرات',amps+' A','⚡')+
  stat('المقبوضات',money(paid),'💵')+
  stat('المستحقات',money(debt),'📋')+
  stat('المصروفات',ratios?money(ratios.expenses):'غير متاح','🧾')+
  stat('الصافي',ratios?money(ratios.net):'غير متاح','💰')+
  '</div>';
}
function reportsPage(){const subs=reportSubscribers();const total=subs.length,amps=subs.reduce((a,s)=>a+Number(s.amps||0),0),paid=db.payments.filter(p=>!p.cancelledAt&&subs.some(s=>s.id===p.subscriberId)).reduce((a,p)=>a+Number(p.amount||0),0),debt=subs.reduce((a,s)=>a+balance(s),0);return `${title('التقارير','ملخص عام قابل للطباعة والتصدير',btn('طباعة التقرير','print-report','secondary')+btn('تصدير CSV','export-csv','soft-btn'))}${reportGeneratorSelect()}${reportMainCharts(paid,debt)}${reportFinancialBars(paid)}${reportSummaryCards(total,amps,paid,debt)}<div class="panel"><h3>ملخص المولدات</h3>${table(['المولدة','السيطرات','المشتركون','الأمبيرات'],db.generators.map(g=>`<tr><td>${esc(g.name)}</td><td>${db.boards.filter(b=>b.generatorId===g.id).length}</td><td>${db.subscribers.filter(s=>s.generatorId===g.id).length}</td><td>${db.subscribers.filter(s=>s.generatorId===g.id).reduce((a,s)=>a+Number(s.amps||0),0)} A</td></tr>`).join(''))}</div>`}
function transferWallet(uid){
if(user.role!=='admin')return;
let u=db.users.find(x=>x.id===uid);
if(!u)return;
modal('تسجيل تسليم للإدارة','<p>المحاسب: <b>'+esc(u.name)+'</b></p><p>الرصيد المتاح: '+money(walletBalance(uid))+'</p><label class="field">المبلغ<input name="amount" type="number" min="1" max="'+walletBalance(uid)+'" required></label><label class="field">ملاحظات<textarea name="note"></textarea></label>','تأكيد التسليم');
$('editForm').onsubmit=e=>{
e.preventDefault();
let d=formData(e),amount=Number(d.amount);
if(!Number.isFinite(amount)||amount<=0||amount>walletBalance(uid)){toast('المبلغ غير صحيح أو أكبر من الرصيد');return}
db.walletTransfers.push({id:id(),accountantId:u.id,accountantName:u.name,amount,date:new Date().toISOString(),note:d.note||'',by:user.name});
log('تسليم محفظة',u.name+' — '+money(amount));
save();closeModal();render();toast('تم تسجيل التسليم');
};
}
function walletPage(){
if(user.role==='admin'){
let accounts=db.users.filter(u=>u.role==='accountant');
let rows=accounts.map(u=>'<tr><td>'+esc(u.name)+'</td><td>'+money(walletCollections(u.id))+'</td><td>'+money(walletTransfersOut(u.id))+'</td><td><b>'+money(walletBalance(u.id))+'</b></td><td><button class="mini" data-action="wallet-transfer" data-id="'+u.id+'">تسجيل تسليم</button></td></tr>').join('');
return title('المحافظ','أرصدة المحاسبين ومحفظة الإدارة')+
'<div class="grid2">'+
'<div class="panel"><h3>محفظة الإدارة</h3><strong>'+money(managementWallet())+'</strong></div>'+
'<div class="panel"><h3>إجمالي أرصدة المحاسبين</h3><strong>'+money(accounts.reduce((n,u)=>n+walletBalance(u.id),0))+'</strong></div></div>'+
'<div class="panel"><h3>محافظ المحاسبين</h3>'+table(['المحاسب','المقبوضات','المسلّم للإدارة','الرصيد المتبقي','الإجراء'],rows)+'</div>'+
'<div class="panel"><h3>سجل تسليم الأموال للإدارة</h3>'+table(['التاريخ','المحاسب','المبلغ','الملاحظات','استلم بواسطة'],db.walletTransfers.slice().reverse().map(t=>'<tr><td>'+new Date(t.date).toLocaleString('en-GB')+'</td><td>'+esc(t.accountantName)+'</td><td>'+money(t.amount)+'</td><td>'+esc(t.note||'—')+'</td><td>'+esc(t.by||'—')+'</td></tr>').join(''))+'</div>';
}
return '<div class="panel"><h2>محفظتي</h2><h3>'+esc(user.name)+'</h3><p>إجمالي المقبوضات: '+money(walletCollections(user.id))+'</p><p>المسلّم للإدارة: '+money(walletTransfersOut(user.id))+'</p><h2>الرصيد المتبقي: '+money(walletBalance(user.id))+'</h2></div>';
}
function expensesPage(){
if(user.role!=='admin')return '<div class="panel">المصروفات متاحة للمدير فقط.</div>';
const types=['صرفيات الكاز','مصروفات الصيانة','الرواتب','مصروفات أخرى'];
let total=db.expenses.reduce((n,x)=>n+Number(x.amount||0),0);
let cards=types.map(t=>{
const amount=db.expenses.filter(x=>x.type===t).reduce((n,x)=>n+Number(x.amount||0),0);
const percent=total>0?(amount/total*100):0;
return '<div class="panel expense-card"><h3>'+t+'</h3><strong>'+money(amount)+'</strong><span class="expense-percent">'+percent.toFixed(1)+'%</span><div class="expense-progress"><div class="expense-progress-fill" style="width:'+percent+'%"></div></div></div>';
}).join('');
const expenseColors=["#ef5350","#9575cd","#20ad70","#ff9c28"];
const expenseAmounts=types.map(t=>db.expenses.filter(x=>x.type===t).reduce((n,x)=>n+Number(x.amount||0),0));
let chartPosition=0;
const chartParts=expenseAmounts.map((amount,i)=>{
const start=chartPosition;
chartPosition+=total>0?amount/total*100:0;
return expenseColors[i]+" "+start+"% "+chartPosition+"%";
});
const chartBackground=total>0?"conic-gradient("+chartParts.join(",")+")":"#cbd5e1";
const chartLegend=types.map((t,i)=>{
const percent=total>0?expenseAmounts[i]/total*100:0;
return "<div class=\"expense-legend-row\"><span class=\"expense-legend-color\" style=\"background:"+expenseColors[i]+"\"></span><b>"+t+"</b><strong>"+percent.toFixed(1)+"%</strong></div>";
}).join("");
const expenseChart=`<div class="panel expense-chart-panel"><div class="expense-chart-layout"><div class="expense-chart-legend">${chartLegend}</div><div class="expense-donut" style="background:${chartBackground}"><div class="expense-donut-center"><b>إجمالي المصروفات</b><strong>${money(total)}</strong></div></div></div></div>`;
let rows=db.expenses.slice().reverse().map(x=>'<tr><td>'+new Date(x.date).toLocaleString('en-GB')+'</td><td>'+esc(x.type)+'</td><td>'+money(x.amount)+'</td><td>'+esc(x.note||'—')+'</td><td>'+esc(x.by||'—')+'</td></tr>').join('');
return title('المصروفات','إدارة مصروفات المولدة',btn('+ تسجيل مصروف','add-expense'))+
'<div class="grid2 expense-grid">'+cards+'</div>'+expenseChart+'<div class="panel expense-total-banner"><h3>إجمالي المصروفات: '+money(total)+'</h3></div>'+
'<div class="panel"><h3>سجل المصروفات</h3>'+table(['التاريخ','التصنيف','المبلغ','الملاحظات','المسجل'],rows)+'</div>';
}
function addExpense(){
if(user.role!=='admin')return;
modal('تسجيل مصروف','<label class="field">التصنيف<select name="type" required><option>صرفيات الكاز</option><option>مصروفات الصيانة</option><option>الرواتب</option><option>مصروفات أخرى</option></select></label><label class="field">المبلغ<input name="amount" type="number" min="1" required></label><label class="field">ملاحظات<textarea name="note"></textarea></label>','حفظ المصروف');
$('editForm').onsubmit=e=>{
e.preventDefault();let d=formData(e),amount=Number(d.amount);
if(!Number.isFinite(amount)||amount<=0){toast('أدخل مبلغاً صحيحاً');return}
db.expenses.push({id:id(),type:d.type,amount,date:new Date().toISOString(),note:d.note||'',by:user.name});
log('مصروف',d.type+' — '+money(amount));save();closeModal();render();toast('تم حفظ المصروف');
};
}
function settingsPage(){return `${title('الإعدادات والمزامنة','إدارة اسم النظام والنسخ الاحتياطي والربط السحابي')}<div class="grid2"><div class="panel"><h3>اسم النظام</h3><label class="field">اسم النشاط<input id="companyName" value="${esc(db.settings.companyName)}"></label><button class="primary" data-action="save-settings">حفظ الاسم</button></div><div class="panel"><h3>النسخ الاحتياطي</h3><p class="muted">احفظ نسخة من جميع المولدات والسيطرات والمشتركين والتسديدات والمستخدمين.</p><div class="actions">${btn('تنزيل نسخة احتياطية','backup','secondary')}<label class="soft-btn">استعادة نسخة<input id="restoreFile" type="file" accept="application/json" hidden></label></div></div></div><div class="panel"><h3>المزامنة السحابية</h3><div class="notice">الحفظ المحلي يعمل حالياً. المزامنة بين أكثر من هاتف تتطلب ربط قاعدة بيانات سحابية آمنة (مثل Supabase أو Firebase) وإنشاء حساب مشروع. لم يتم تفعيل الاتصال السحابي بعد، لذلك لا تعتبر البيانات متزامنة بين الأجهزة في هذه النسخة.</div><p><b>الحالة:</b> <span class="tag warn">بانتظار إعداد الخادم</span></p><p class="muted">بعد تجهيز مشروع السحابة نضيف تسجيل دخول لكل مستخدم ومزامنة تلقائية مع قواعد صلاحيات على الخادم.</p></div><div class="panel"><h3>سجل العمليات</h3>${table(['التاريخ','المستخدم','العملية','التفاصيل'],db.logs.slice(0,20).map(l=>`<tr><td>${new Date(l.date).toLocaleString('en-GB')}</td><td>${esc(l.user)}</td><td>${esc(l.action)}</td><td>${esc(l.detail)}</td></tr>`).join(''))}</div>`}
function field(label,name,value='',type='text',extra=''){return `<label class="field">${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`}function selectField(label,name,items,value=''){return `<label class="field">${label}<select name="${name}">${items.map(x=>`<option value="${x.id}" ${x.id===value?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label>`}
function modal(title,body,submitText='حفظ'){ $('modalRoot').innerHTML=`<div class="modal-backdrop" id="backdrop"><form class="modal" id="editForm"><h3>${title}</h3>${body}<div class="modal-actions"><button class="primary" type="submit">${submitText}</button><button class="soft-btn" type="button" id="cancelModal">إلغاء</button></div></form></div>`;$('cancelModal').onclick=closeModal;$('backdrop').onclick=e=>{if(e.target.id==='backdrop')closeModal()}}


function receiptWhatsAppNumber(phone){
 const raw=String(phone||'').trim();
 const digits=raw.replace(/\D/g,'');
 if(/^07\d{9}$/.test(digits))return '964'+digits.slice(1);
 if(/^9647\d{9}$/.test(digits))return digits;
 if(/^009647\d{9}$/.test(digits))return digits.slice(2);
 return '';
}
function showReceiptPreview(data){
 $('modalRoot').innerHTML=
 '<div class="modal-backdrop" id="backdrop">'+
 '<div class="modal receipt-preview-modal">'+
 '<h3>معاينة الوصل</h3>'+
 receiptTemplate(data)+
 '<div class="modal-actions">'+
 '<button type="button" class="printer-btn" id="shareReceiptImage">🖼️ مشاركة الوصل كصورة</button>'+
 '<button type="button" class="printer-btn" id="shareReceiptText">📱 مشاركة الوصل كنص</button>'+
 (receiptWhatsAppNumber(data.phone)?'<button type="button" class="printer-btn" id="sendReceiptWhatsApp">🟢 واتساب المشترك</button>':'')+
 '<button type="button" class="soft-btn" id="closeReceiptPreview">إغلاق</button>'+
 '</div></div></div>';

 $('shareReceiptImage').onclick=async()=>{
  const button=$('shareReceiptImage');
  const paper=document.querySelector('.receipt-preview-modal .receipt-paper');
  if(!paper||!window.ReceiptImage?.toBlob){
   toast('مكتبة إنشاء الصور غير متاحة');
   return;
  }
  button.disabled=true;
  const original=button.textContent;
  button.textContent='جاري تجهيز الصورة...';
  try{
   const blob=await window.ReceiptImage.toBlob(paper,{
    backgroundColor:'#ffffff',
    pixelRatio:2,
    cacheBust:true
   });
   if(!blob)throw new Error('تعذر إنشاء الصورة');
   const file=new File([blob],'receipt-'+data.receiptNo+'.png',{
    type:'image/png'
   });
   if(navigator.share&&navigator.canShare?.({files:[file]})){
    await navigator.share({
     title:'وصل استلام',
     files:[file]
    });
   }else{
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download=file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    toast('تم تجهيز الصورة للتنزيل والمشاركة');
   }
  }catch(err){
   if(err.name!=='AbortError'){
    console.error(err);
    toast('تعذر إنشاء أو مشاركة صورة الوصل');
   }
  }finally{
   button.disabled=false;
   button.textContent=original;
  }
 };
 $('shareReceiptText').onclick=async()=>{
  const text=[
   data.company,
   data.generator,
   'وصل استلام رقم: '+data.receiptNo,
   'المشترك: '+data.subscriber,
   'رقم الجوزة: '+data.socket,
   'السيطرة: '+data.board,
   'المبلغ المستلم: '+money(data.amount),
   'الرصيد المتبقي: '+money(data.remaining),
   'طريقة الدفع: '+data.method,
   'المحاسب: '+data.accountant,
   data.warning
  ].join('\n');
  try{
   if(navigator.share){
    await navigator.share({title:'وصل استلام',text});
   }else{
    await navigator.clipboard.writeText(text);
    toast('تم نسخ تفاصيل الوصل للمشاركة');
   }
  }catch(err){
   if(err.name!=='AbortError')
    toast('تعذرت المشاركة');
  }
 };

 const waButton=$('sendReceiptWhatsApp');
 if(waButton)waButton.onclick=()=>{
  const phone=receiptWhatsAppNumber(data.phone);
  const text=[
   data.company,
   data.generator,
   'وصل استلام رقم: '+data.receiptNo,
   'المشترك: '+data.subscriber,
   'رقم الجوزة: '+data.socket,
   'السيطرة: '+data.board,
   'المبلغ المستلم: '+money(data.amount),
   'الرصيد المتبقي: '+money(data.remaining),
   'طريقة الدفع: '+data.method,
   'التاريخ: '+new Date(data.date).toLocaleString('en-GB'),
   'المحاسب: '+data.accountant,
   data.warning
  ].join('\n');
  window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(text),'_blank');
 };
 $('closeReceiptPreview').onclick=closeModal;
 $('backdrop').onclick=e=>{
  if(e.target.id==='backdrop')closeModal();
 };
}
function closeModal(){$('modalRoot').innerHTML=''}function formData(e){return Object.fromEntries(new FormData(e.target).entries())}
function openEntity(type,record={}){let editing=!!record.id;let titleText=(editing?'تعديل ':'إضافة ')+({generator:'مولدة',board:'سيطرة',subscriber:'مشترك',user:'مستخدم'}[type]);let body='';if(type==='generator'){let r=record.monthlyRates||{};body=field('اسم المولدة','name',record.name||'')+field('الموقع','location',record.location||'')+(user?.role==='admin'?`<h4>سعر الأمبير الشهري</h4><div class="form-grid">${field('الاشتراك العادي','rateNormal',r.normal||0,'number','min="0" step="any"')}${field('الاشتراك الذهبي','rateGold',r.gold||0,'number','min="0" step="any"')}${field('الاشتراك المباشر','rateDirect',r.direct||0,'number','min="0" step="any"')}</div>`:`<p>أسعار الأمبير الشهرية: عادي ${money(r.normal||0)} — ذهبي ${money(r.gold||0)} — مباشر ${money(r.direct||0)}</p>`)+`<label class="field">ملاحظات<textarea name="notes">${esc(record.notes||'')}</textarea></label>`;}if(type==='board')body=selectField('المولدة','generatorId',db.generators,record.generatorId||db.generators[0]?.id)+field('اسم السيطرة','name',record.name||'')+field('رقم السيطرة','code',record.code||'');if(type==='subscriber')body=selectField('المولدة','generatorId',db.generators,record.generatorId||db.generators[0]?.id)+selectField('السيطرة','boardId',db.boards.filter(b=>!record.generatorId||b.generatorId===record.generatorId),record.boardId||db.boards[0]?.id)+`<label class="field">نوع الاشتراك<select name="subscriptionType"><option value="normal" ${!record.subscriptionType||record.subscriptionType==='normal'?'selected':''}>عادي</option><option value="gold" ${record.subscriptionType==='gold'?'selected':''}>ذهبي</option><option value="direct" ${record.subscriptionType==='direct'?'selected':''}>مباشر</option></select></label><div class="form-grid"><label class="field">حالة الاشتراك<select name="status"><option value="active" ${record.status!=='suspended'?'selected':''}>نشط</option><option value="suspended" ${record.status==='suspended'?'selected':''}>معلّق</option></select></label>${field('اسم المشترك','name',record.name||'')}${field('رقم الجوزة','code',record.code||'')}${field('رقم الهاتف','phone',record.phone||'','tel')}${field('عدد الأمبيرات','amps',record.amps||'','number','min="0" step="0.5"')}${field('دين سابق','previousDebt',record.previousDebt||'0','number','min="0"')}</div><label class="field">العنوان / ملاحظات<textarea name="note">${esc(record.note||'')}</textarea></label>`;if(type==='user')body=`<div class="form-grid">${field('الاسم','name',record.name||'')}${field('اسم المستخدم','username',record.username||'')}${field('كلمة المرور','password',record.password||'','text')}</div><label class="field">الدور<select name="role"><option value="accountant" ${record.role==='accountant'?'selected':''}>محاسب</option><option value="viewer" ${record.role==='viewer'?'selected':''}>مشاهد</option></select></label><h4>الصلاحيات</h4><div class="permission-grid">${PERMS.map(([p,l])=>`<label class="checkline"><input type="checkbox" name="permissions" value="${p}" ${(record.permissions||['view','payments','reports']).includes(p)?'checked':''}>${l}</label>`).join('')}</div>`;
 modal(titleText,`<div class="form-grid">${body}</div>`);$('editForm').onsubmit=e=>{e.preventDefault();let d=formData(e);if(type==='user')d.permissions=[...e.target.querySelectorAll('[name="permissions"]:checked')].map(x=>x.value);if(type==='generator'){
 const oldRates=record.monthlyRates||{normal:0,gold:0,direct:0};
 if(user?.role==='admin'){
  const rates={normal:Number(d.rateNormal||0),gold:Number(d.rateGold||0),direct:Number(d.rateDirect||0)};
  const history=[...(record.monthlyRateHistory||[])];
  if(editing&&!history.length)history.push({effectiveMonth:db.billingStartMonth||'2027-01',rates:{...oldRates}});
  const changed=JSON.stringify(rates)!==JSON.stringify(oldRates);
  if(!editing||changed){
   const firstMonth=db.billingStartMonth||'2027-01';
   const next=nextMonthKey();
   const effectiveMonth=editing?(monthNumber(next)<monthNumber(firstMonth)?firstMonth:next):firstMonth;
   const entry={effectiveMonth,rates:{...rates}};
   const index=history.findIndex(x=>x.effectiveMonth===effectiveMonth);
   if(index>=0)history[index]=entry;else history.push(entry);
  }
  d.monthlyRates=rates;
  d.monthlyRateHistory=history;
  delete d.rateNormal;delete d.rateGold;delete d.rateDirect;
 }else{
  d.monthlyRates=oldRates;
  d.monthlyRateHistory=record.monthlyRateHistory||[];
 }
}if(type==='subscriber'){
 d.amps=+d.amps;

 d.previousDebt=+d.previousDebt;
 if(editing){
  d.billingOpeningBalance=record.billingOpeningBalance??record.previousDebt??d.previousDebt;
  d.billingStartMonth=record.billingStartMonth||db.billingStartMonth||'2027-01';
 }else{
  d.billingOpeningBalance=d.previousDebt;
  d.billingStartMonth=monthKey();
  d.billingStartImmediate=true;
 }
 if(!d.code)d.code=String(db.subscribers.length+1).padStart(3,'0');
}if(editing){if(type==='subscriber'){if(record.status!==d.status){const history=[...(record.statusHistory||[])];if(!history.length)history.push({status:record.status||'active',effectiveMonth:record.billingStartMonth||db.billingStartMonth||'2027-01'});const effectiveMonth=nextMonthKey();const entry={status:d.status||'active',effectiveMonth};const index=history.findIndex(x=>x.effectiveMonth===effectiveMonth);if(index>=0)history[index]=entry;else history.push(entry);d.statusHistory=history;}const history=[...(record.subscriptionHistory||[])];if(!history.length)history.push({effectiveMonth:record.billingStartMonth||db.billingStartMonth||'2027-01',generatorId:record.generatorId,subscriptionType:record.subscriptionType||'normal',amps:Number(record.amps||0)});const changed=record.generatorId!==d.generatorId||(record.subscriptionType||'normal')!==(d.subscriptionType||'normal')||Number(record.amps||0)!==Number(d.amps||0);if(changed){const effectiveMonth=nextMonthKey();const entry={effectiveMonth,generatorId:d.generatorId,subscriptionType:d.subscriptionType||'normal',amps:Number(d.amps||0)};const index=history.findIndex(x=>x.effectiveMonth===effectiveMonth);if(index>=0)history[index]=entry;else history.push(entry);}d.subscriptionHistory=history;}Object.assign(record,d);log('تعديل',titleText+': '+(record.name||record.username))}else{d.id=id();if(type==='subscriber'){d.statusHistory=[{status:d.status||'active',effectiveMonth:d.billingStartMonth||db.billingStartMonth||'2027-01'}];d.subscriptionHistory=[{effectiveMonth:d.billingStartMonth||db.billingStartMonth||'2027-01',generatorId:d.generatorId,subscriptionType:d.subscriptionType||'normal',amps:Number(d.amps||0)}];}if(type==='generator')db.generators.push(d);if(type==='board')db.boards.push(d);if(type==='subscriber'){db.subscribers.push(d);ensureMonthlyCharges()}if(type==='user'){if(db.users.some(u=>u.username===d.username)){toast('اسم المستخدم موجود مسبقاً');return}d.role=d.role||'accountant';db.users.push(d)}log('إضافة',titleText+': '+(d.name||d.username))}save();closeModal();render();toast('تم الحفظ بنجاح')};}
function pay(id0){
 const s=db.subscribers.find(x=>x.id===id0);
 if(!s)return;
 const due=balance(s);
 if(due<=0){toast('لا يوجد رصيد مستحق على هذا المشترك');return}
 modal('تسجيل تسديد',`
 <p><b>${esc(s.name)}</b> — الرصيد المتبقي: <b>${money(due)}</b></p>
 <label class="field">نوع التسديد
 <select name="paymentType"><option value="partial">تسديد جزئي</option><option value="full">تسديد كامل</option></select></label>
 ${field('المبلغ المستلم','amount','','number','min="1" step="any" required')}
 ${field('طريقة الدفع','method','نقداً')}
 <label class="field">ملاحظات<textarea name="note"></textarea></label>
 <p class="muted">أدخل المبلغ المستلم فعلياً. التسديد الكامل يجب أن يساوي كامل الرصيد المتبقي، والتسديد الجزئي يُخصم من الرصيد.</p>
 `,'تسديد وطباعة وصل');
 $('editForm').onsubmit=e=>{
  e.preventDefault();
  const d=formData(e);
  const currentDue=balance(s);
  const amount=Number(d.amount);
  if(d.paymentType==='full' && amount!==currentDue){
    toast('التسديد الكامل يجب أن يساوي الرصيد المتبقي');
    return;
  }
  if(currentDue<=0){toast('لا يوجد رصيد مستحق');return}
  if(!Number.isFinite(amount)||amount<=0){toast('أدخل مبلغاً صحيحاً');return}
  if(amount>currentDue){toast('المبلغ أكبر من الرصيد المتبقي');return}
  const p={id:id(),subscriberId:s.id,amount,method:d.method,note:d.note,date:new Date().toISOString(),by:user.name,accountantId:user.id,accountantName:user.name,receiptNo:++db.receiptCounter,paymentType:d.paymentType};
  db.payments.push(p);
  log(d.paymentType==='full'?'تسديد كامل':'تسديد جزئي',s.name+' — '+money(p.amount));
  save();closeModal();render();receipt(p,s);
 };
}
function cancelPayment(id0){
 if(!allowed('payments')){toast('لا تملك صلاحية إلغاء الوصل');return}
 const p=db.payments.find(x=>x.id===id0);
 if(!p||p.cancelledAt){toast('الوصل غير موجود أو ملغى سابقاً');return}
 const s=db.subscribers.find(x=>x.id===p.subscriberId);
 if(!confirm('تأكيد إلغاء الوصل رقم '+(p.receiptNo||'—')+' للمشترك '+(s?.name||'—')+' بمبلغ '+money(p.amount)+'؟'))return;
 p.cancelledAt=new Date().toISOString();
 p.cancelledBy=user.name;
 p.cancelledById=user.id;
 log('إلغاء وصل','الوصل رقم '+(p.receiptNo||'—')+' — '+(s?.name||'مشترك')+' — '+money(p.amount));
 save();render();toast('تم إلغاء الوصل واستبعاده من الحسابات');
}

function receiptData(p,s){
 const board=db.boards.find(b=>b.id===s.boardId);
 const remaining=balance(s);
 return {
  company:db.settings.companyName||'إدارة المولدة',
  generator:genName(s.generatorId),
  receiptNo:p.receiptNo||'—',
  subscriber:s.name||'—',
  phone:s.phone||'',
  socket:s.code||'—',
  board:board?.name||'—',
  boardCode:board?.code||'',
  amount:Number(p.amount||0),
  remaining,
  debt:remaining>0?remaining:0,
  method:p.method||'نقداً',
  date:p.date,
  accountant:p.accountantName||p.by||'—',
  note:p.note||'',
  warning:'المولد غير مسؤول عن الجوزات والأسلاك وعن أي أضرار أو أعطال للأجهزة الكهربائية.'
 };
}

function receiptTemplate(d){
 const row=(label,value)=>'<div class="receipt-row"><b>'+esc(label)+'</b><span>'+esc(value)+'</span></div>';
 const date=new Date(d.date);
 return '<div class="receipt-paper" dir="rtl">'+
 '<header><h2>'+esc(d.company)+'</h2><h3>'+esc(d.generator)+'</h3><strong>وصل استلام</strong></header>'+
 '<div class="receipt-numbers">'+
 '<span>رقم الوصل: '+esc(d.receiptNo)+'</span>'+
 '<span>رقم الجوزة: '+esc(d.socket)+'</span>'+
 '<span>السيطرة: '+esc(d.board)+' '+esc(d.boardCode)+'</span></div>'+
 row('اسم المشترك',d.subscriber)+
 (d.phone?row('رقم الموبايل',d.phone):'')+
 '<div class="receipt-amount">'+row('المبلغ المستلم',money(d.amount))+'</div>'+
 row('الرصيد المتبقي / الديون المستحقة',money(d.remaining))+
 row('طريقة الدفع',d.method)+
 '<hr>'+
 row('التاريخ',date.toLocaleDateString('en-GB'))+
 row('الوقت',date.toLocaleTimeString('en-GB'))+
 row('اسم المحاسب',d.accountant)+
 (d.note?row('ملاحظات',d.note):'')+
 '<div class="receipt-thanks">شكراً لتسديدكم</div>'+
 '<div class="receipt-warning"><b>ملاحظة</b><p>'+esc(d.warning)+'</p></div>'+
 '</div>';
}

async function receiptImageData(data){
 if(!window.ReceiptImage?.toPng)
  throw new Error('مكتبة الصور غير متاحة');

 const holder=document.createElement('div');
 holder.style.cssText='position:fixed;left:-10000px;top:0;width:384px;background:white;z-index:-1;';
 holder.innerHTML=receiptTemplate(data);
 document.body.appendChild(holder);

 try{
  const paper=holder.querySelector('.receipt-paper');
  paper.style.width='384px';
  paper.style.maxWidth='none';
  paper.style.margin='0';
  return await window.ReceiptImage.toPng(paper,{
   backgroundColor:'#ffffff',
   pixelRatio:1,
   cacheBust:true
  });
 }finally{
  holder.remove();
 }
}
async function receipt(p,s){
 if(!p||p.cancelledAt){toast('لا يمكن طباعة وصل ملغى');return}
 const bt=window.BluetoothPrinter;
 const address=db.settings.printerAddress;
 if(!address){toast('تم حفظ التسديد، لكن لم يتم تحديد الطابعة');return}
 if(!bt){toast('تم حفظ التسديد، لكن إضافة الطابعة غير متاحة');return}
 const lines=[
  db.settings.companyName||'إدارة المولدة',
  'وصل استلام رقم: '+p.receiptNo,
  '------------------------------',
  'المشترك: '+s.name,
  'رقم الجوزة: '+(s.code||'—'),
  'المبلغ المستلم: '+money(p.amount),
  'الرصيد المتبقي: '+money(balance(s)),
  'طريقة الدفع: '+(p.method||'نقداً'),
  'التاريخ: '+new Date(p.date).toLocaleString('en-GB'),
  'المحاسب: '+(p.by||''),
  'ملاحظات: '+(p.note||'—'),
  '------------------------------',
  'شكراً لتسديدكم'
 ];
 try{
  if(!printerConnected){await bt.connect({address});printerConnected=true}
  const ps={...PRINTER_DEFAULTS,...(db.settings.printerOptions||{})};
  const data=receiptData(p,s);
  const image=await receiptImageData(data);
  if(!bt.printImage)
   throw new Error('طباعة الصور غير مدعومة في هذه النسخة');
  await bt.printImage({data:image});
  db.receiptPrintCounter=Number(db.receiptPrintCounter||0)+1;
  save();
  toast('تم إرسال وصل التسديد إلى الطابعة');
 }catch(err){
  printerConnected=false;
  toast('تم حفظ التسديد، لكن تعذرت الطباعة: '+(err?.message||err));
 }
}
function del(type,id0){
 if(type==='subscriber'&&user?.role!=='admin'){
  toast('الحذف النهائي للمشتركين للمدير فقط');return;
 }
 let collection={generator:'generators',board:'boards',subscriber:'subscribers',user:'users'}[type];
 let item=db[collection]?.find(x=>x.id===id0);
 if(!item)return;
 if(type==='generator'&&(db.boards.some(x=>x.generatorId===id0)||db.subscribers.some(x=>x.generatorId===id0))){toast('لا يمكن حذف مولدة مرتبطة بسيطرات أو مشتركين');return}
 if(type==='board'&&db.subscribers.some(x=>x.boardId===id0)){toast('لا يمكن حذف سيطرة تحتوي مشتركين');return}
 if(type==='user'&&item.id==='u1'){toast('لا يمكن حذف المدير الأساسي');return}
 if(type==='subscriber'){
  if(!confirm('تأكيد الحذف النهائي للمشترك: '+item.name+'؟ سيتم حذف جميع بياناته وتسديداته واستحقاقاته، ولا يمكن التراجع.'))return;
  db.subscribers=db.subscribers.filter(x=>x.id!==id0);
  db.payments=db.payments.filter(x=>x.subscriberId!==id0);
  db.monthlyCharges=(db.monthlyCharges||[]).filter(x=>x.subscriberId!==id0);
  if(selectedSubscriberId===id0)selectedSubscriberId=null;
 }else{
  if(!confirm('هل أنت متأكد من الحذف؟'))return;
  db[collection]=db[collection].filter(x=>x.id!==id0);
 }
 if(type!=='subscriber')log('حذف',item.name||item.username);
 save();render();toast('تم الحذف بنجاح');
}


function savePrinterOptions(){
 const options={...PRINTER_DEFAULTS,...(db.settings.printerOptions||{})};
 document.querySelectorAll('[data-printer-option]').forEach(el=>{
  const key=el.dataset.printerOption;
  if(el.type==='checkbox'){
   options[key]=el.checked;
  }else{
   const n=Number(el.value);
   const min=Number(el.min||0);
   const max=Number(el.max||100);
   options[key]=Math.max(min,Math.min(max,n));
  }
 });
 db.settings.printerOptions=options;
 printerAutoConnect=options.autoConnect;
 save();
 toast('تم حفظ إعدادات الطابعة');
}
async function printerAction(action,address){
const bt=window.BluetoothPrinter;
if(!bt){toast('إضافة الطابعة غير متاحة');return}
try{

if(action==='printer-save-options'){
 savePrinterOptions();
 return;
}
if(action==='printer-settings'){
 document.getElementById('printer-settings-card')
 ?.scrollIntoView({behavior:'smooth',block:'start'});
 return;
}
if(action==='printer-preview'){
 const p=db.payments.slice().reverse().find(x=>!x.cancelledAt);
 if(!p){
  toast('لا يوجد وصل محفوظ للمعاينة');
  return;
 }
 const subscriber=db.subscribers.find(x=>x.id===p.subscriberId);
 if(!subscriber){
  toast('تعذر العثور على بيانات المشترك');
  return;
 }
 const data=receiptData(p,subscriber);
 showReceiptPreview(data);
 return;
}
if(action==='printer-refresh'){
const r=await bt.list();
printerDevices=r.devices||[];
render();
toast('تم تحديث قائمة الأجهزة');
}
if(action==='printer-connect'){
if(!address)return;
await bt.connect({address});
const d=printerDevices.find(x=>x.address===address);
db.settings.printerAddress=address;
db.settings.printerName=d?.name||'PT_210';
printerConnected=true;
printerAutoConnect=true;
save();render();toast('تم الاتصال بالطابعة');
}
if(action==='printer-disconnect'){
await bt.disconnect();
printerConnected=false;printerAutoConnect=false;render();toast('تم قطع اتصال الطابعة');
}
if(action==='printer-test'){
if(!db.settings.printerAddress){toast('اختر الطابعة واتصل بها أولاً');return}
if(!printerConnected){await bt.connect({address:db.settings.printerAddress});printerConnected=true}
await bt.printArabic({data:'اختبار الطابعة PT_210\nإدارة المولدة\n\n\n'});
save();render();toast('تم إرسال ورقة الاختبار للطابعة');
}
}catch(err){printerConnected=false;toast('تعذر تنفيذ أمر الطابعة: '+(err?.message||err))}
}
$('page').addEventListener('click',e=>{const detail=e.target.closest('[data-report-detail]');if(detail){toast(detail.dataset.reportDetail);return}let back=e.target.closest('[data-action="page-back"]');if(back){goBack();return}let jump=e.target.closest('[data-page-jump]');if(jump){navigateTo(jump.dataset.pageJump);return}let b=e.target.closest('[data-action]');if(!b)return;let a=b.dataset.action,id0=b.dataset.id;if(a==='set-generator-capacity'){setGeneratorCapacity();return}if(a==='subscription-rate'){openSubscriptionRate(b.dataset.rateType);return}if(a==='subscriber-details'){selectedSubscriberId=id0;navigateTo('subscriber-details');return}if(a.startsWith('printer-')){printerAction(a,b.dataset.address);return}if(a==='add-generator'||a==='add-board'||a==='add-subscriber'||a==='add-user'){if(!allowed('add')&&a!=='add-user'){toast('لا تملك صلاحية الإضافة');return}if(a==='add-user'&&user.role!=='admin'){toast('هذه الصلاحية للمدير فقط');return}let t=a.replace('add-','');if((t==='board'||t==='subscriber')&&!db.generators.length){toast('أضف مولدة أولاً');return}if(t==='subscriber'&&!db.boards.length){toast('أضف سيطرة أولاً');return}openEntity(t);return}if(a.startsWith('edit-')){if(!allowed('edit'))return;let t=a.slice(5),col={generator:'generators',board:'boards',subscriber:'subscribers',user:'users'}[t];if(t==='user'&&user.role!=='admin')return;openEntity(t,db[col].find(x=>x.id===id0));return}if(a.startsWith('delete-')){if(!allowed('delete'))return;let t=a.slice(7);if((t==='user'||t==='subscriber')&&user.role!=='admin'){toast('الحذف النهائي للمشتركين والمستخدمين للمدير فقط');return}del(t,id0);return}if(a==='pay'){if(!allowed('payments'))return;pay(id0)}if(a==='cancel-payment'){cancelPayment(id0);return}if(a==='wallet-transfer'){transferWallet(id0);return}if(a==='add-expense'){addExpense();return}if(a==='backup')backup();if(a==='export-csv')csv();if(a==='print-report')window.print();if(a==='save-settings'){db.settings.companyName=$('companyName').value.trim()||'إدارة المولدة';log('إعدادات','تعديل اسم النشاط');save();toast('تم حفظ الاسم')}});
$('page').addEventListener('input',e=>{if(e.target.id==='subSearch'){let pos=e.target.selectionStart;render();let el=$('subSearch');el.focus();el.setSelectionRange(pos,pos)}});$('page').addEventListener('change',e=>{if(e.target.id==='reportGeneratorSelect'){reportGeneratorId=e.target.value;render();return}if(e.target.id==='subGen'||e.target.id==='dashGen'){selectedGenerator=e.target.value;render()}if(e.target.id==='restoreFile'){let f=e.target.files[0];if(!f)return;let r=new FileReader();r.onload=()=>{try{let d=JSON.parse(r.result);if(!d.generators||!d.subscribers||!d.users)throw Error();if(confirm('سيتم استبدال البيانات الحالية. هل تريد المتابعة؟')){db=d;save();render();toast('تمت استعادة النسخة')}}catch{toast('ملف النسخة غير صالح')}};r.readAsText(f)}});
function backup(){const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='backup-generator-'+new Date().toISOString().slice(0,10)+'.json';a.click();URL.revokeObjectURL(a.href);toast('تم تجهيز النسخة الاحتياطية')}
function csv(){let rows=[['رقم الجوزة','الاسم','الهاتف','المولدة','السيطرة','الأمبير','سعر الأمبير','الرصيد'],...db.subscribers.map(s=>[s.code,s.name,s.phone,genName(s.generatorId),boardName(s.boardId),s.amps,rateForMonth(db.generators.find(g=>g.id===s.generatorId),['normal','gold','direct'].includes(s.subscriptionType)?s.subscriptionType:'normal',monthKey()),balance(s)])];let text='\ufeff'+rows.map(r=>r.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\n');let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));a.download='subscribers.csv';a.click();URL.revokeObjectURL(a.href)}
setInterval(()=>{if(user&&document.visibilityState==='visible'&&printerAutoConnect&&!printerConnected)connectSavedPrinter(true)},15000);
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));

// More menu toggle handler
$('moreBtn').addEventListener('click', () => {
  const menu = $('moreMenu');
  const opened = !menu.classList.contains('hidden');
  menu.classList.toggle('hidden', opened);
  $('moreBtn').setAttribute('aria-expanded', String(!opened));
});


// More menu logout handler
$('moreMenu').addEventListener('click', e => {
  const button = e.target.closest('[data-more="logout"]');
  if (!button) return;

  if (!confirm('هل تريد تسجيل الخروج من التطبيق؟')) return;

  $('moreMenu').classList.add('hidden');
  $('moreBtn').setAttribute('aria-expanded', 'false');
  $('logoutBtn').click();
});


// More menu about handler
$('moreMenu').addEventListener('click', e => {
  if (!e.target.closest('[data-more="about"]')) return;

  $('moreMenu').classList.add('hidden');
  $('moreBtn').setAttribute('aria-expanded', 'false');

  alert(
    'إدارة المولدة\n' +
    'الإصدار: 1.0.0\n\n' +
    'تطبيق لإدارة المولدات والمشتركين والتسديدات والمصروفات والحسابات.\n\n' +
    'يدعم الطباعة الحرارية عبر Bluetooth.'
  );
});


// More menu rights handler
$('moreMenu').addEventListener('click', e => {
  if (!e.target.closest('[data-more="rights"]')) return;

  $('moreMenu').classList.add('hidden');
  $('moreBtn').setAttribute('aria-expanded', 'false');

  $('modalRoot').innerHTML = `
    <div class="modal-backdrop" id="rightsBackdrop">
      <div class="modal" dir="rtl">
        <h3>© حقوق التطبيق</h3>
        <p><b>الجهة:</b> مولدة أنوار الزهراء</p>
        <p><b>صاحب الحقوق:</b> ناصر الكهربائي</p>
        <p><b>رقم التواصل:</b> 07703596230</p>
        <p><b>البريد الإلكتروني:</b> slgjlusa3@gmail.com</p>
        <p><b>جميع الحقوق محفوظة.</b></p>
        <p>يُمنع استخدام التطبيق أو نسخه أو إعادة توزيعه أو تعديله دون موافقة مسبقة من صاحب الحقوق.</p>
        <button type="button" class="primary wide" id="closeRights">إغلاق</button>
      </div>
    </div>`;

  $('closeRights').onclick = closeModal;
  $('rightsBackdrop').onclick = e => {
    if (e.target.id === 'rightsBackdrop') closeModal();
  };
});


// More menu terms handler
$('moreMenu').addEventListener('click', e => {
  if (!e.target.closest('[data-more="terms"]')) return;

  $('moreMenu').classList.add('hidden');
  $('moreBtn').setAttribute('aria-expanded', 'false');

  $('modalRoot').innerHTML = `
    <div class="modal-backdrop" id="termsBackdrop">
      <div class="modal" dir="rtl">
        <h3>📜 اتفاقية الاستخدام</h3>
        <div style="max-height:60vh;overflow-y:auto;line-height:2">
          <p><b>1. الغرض من التطبيق:</b> إدارة المولدات والمشتركين والحسابات والتسديدات والمصروفات.</p>
          <p><b>2. مسؤولية المستخدم:</b> التأكد من صحة البيانات المالية والمعلومات المدخلة.</p>
          <p><b>3. حفظ البيانات:</b> يستخدم التطبيق التخزين المحلي لحفظ المعلومات.</p>
          <p><b>4. النسخ الاحتياطي:</b> يُنصح بإنشاء نسخ احتياطية دورية للحفاظ على البيانات.</p>
          <p><b>5. الطباعة:</b> يجب التأكد من صحة الوصولات قبل تسليمها للمشتركين.</p>
          <p><b>6. الخصوصية:</b> يُمنع مشاركة بيانات المشتركين دون موافقة أو مسوّغ قانوني.</p>
          <p><b>7. الاستخدام الحصري:</b> هذا التطبيق مخصص حصرياً لإدارة مولدة أنوار الزهراء.</p>
          <p><b>8. حقوق الاستخدام:</b> يُمنع استخدام التطبيق أو نسخه أو إعادة توزيعه أو تعديله دون موافقة مسبقة من صاحب الحقوق.</p>
        </div>
        <button type="button" class="primary wide" id="closeTerms">إغلاق</button>
      </div>
    </div>`;

  $('closeTerms').onclick = closeModal;
  $('termsBackdrop').onclick = e => {
    if (e.target.id === 'termsBackdrop') closeModal();
  };
});
})();
