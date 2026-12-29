(()=>{'use strict';
const KEY='mawlida_manager_v1';const PERMS=[['view','عرض البيانات'],['add','إضافة البيانات'],['edit','تعديل البيانات'],['delete','حذف البيانات'],['payments','تسجيل التسديدات'],['prices','تعديل الأسعار'],['reports','عرض التقارير'],['staff','إدارة المستخدمين']];
const defaults=()=>({settings:{companyName:'إدارة المولدة',currency:'د.ع'},users:[{id:'u1',name:'المدير العام',username:'admin',password:'admin123',role:'admin',permissions:PERMS.map(x=>x[0])}],generators:[{id:'g1',name:'المولدة الرئيسية',location:'',notes:''}],boards:[{id:'b1',generatorId:'g1',name:'السيطرة الأولى',code:'1'}],subscribers:[],payments:[],logs:[]});
let db=load(),user=null,page='dashboard',selectedGenerator='all',printerDevices=[],printerConnected=false,pageHistory=[];const $=id=>document.getElementById(id);function load(){try{let d=JSON.parse(localStorage.getItem(KEY))||defaults();d.walletTransfers=d.walletTransfers||[];d.expenses=d.expenses||[];d.receiptCounter=Number(d.receiptCounter||0);return d}catch{return defaults()}}function save(){localStorage.setItem(KEY,JSON.stringify(db));$('syncStatus').textContent='● محفوظ محلياً'}function id(){return 'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}function money(n){return Number(n||0).toLocaleString('en-US')+' د.ع'}function toast(t){$('toast').textContent=t;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2400)}function log(action,detail){db.logs.unshift({id:id(),date:new Date().toISOString(),user:user?.name||'النظام',action,detail});db.logs=db.logs.slice(0,500)}function allowed(p){return user&&(user.role==='admin'||user.permissions?.includes(p))}function genName(gid){return db.generators.find(x=>x.id===gid)?.name||'—'}function boardName(bid){return db.boards.find(x=>x.id===bid)?.name||'—'}function activeSubs(){return db.subscribers.filter(s=>selectedGenerator==='all'||s.generatorId===selectedGenerator)}
function showApp(){ $('login').classList.add('hidden');$('app').classList.remove('hidden');$('userInfo').innerHTML=`<b>${esc(user.name)}</b><small>${user.role==='admin'?'مدير عام':'محاسب / مستخدم'}</small>`;render()}
$('loginBtn').onclick=()=>{const u=db.users.find(x=>x.username===$('loginUser').value.trim()&&x.password===$('loginPass').value);if(!u){$('loginError').textContent='اسم المستخدم أو كلمة المرور غير صحيحة';return}user=u;$('loginError').textContent='';showApp()};$('loginPass').addEventListener('keydown',e=>{if(e.key==='Enter')$('loginBtn').click()});$('logoutBtn').onclick=()=>{user=null;$('app').classList.add('hidden');$('login').classList.remove('hidden')};$('menuBtn').onclick=()=>$('app').querySelector('.sidebar').classList.toggle('open');$('nav').onclick=e=>{const b=e.target.closest('[data-page]');if(!b)return;pageHistory=[];page=b.dataset.page;$('app').querySelector('.sidebar').classList.remove('open');render()};$('profileBtn').onclick=()=>navigateTo('staff');
function title(t,sub,btn=''){return `<div class="page-head"><div><h2>${t}</h2><p>${sub||''}</p></div><div class="actions">${btn}</div></div>`}function btn(text,fn,cls='primary'){return `<button class="${cls}" data-action="${fn}">${text}</button>`}function stat(label,value,icon,small=''){return `<div class="stat"><div class="stat-top"><span>${label}</span><span class="stat-icon">${icon}</span></div><strong>${value}</strong><small>${small}</small></div>`}function table(headers,rows,empty='لا توجد بيانات حتى الآن'){return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows||`<tr><td colspan="${headers.length}" class="empty"><b>${empty}</b>ابدأ بإضافة البيانات</td></tr>`}</tbody></table></div>`}function actionBtns(type,x){return `<div class="row-actions">${allowed('edit')?`<button class="mini" data-action="edit-${type}" data-id="${x.id}">تعديل</button>`:''}${allowed('delete')?`<button class="mini" data-action="delete-${type}" data-id="${x.id}">حذف</button>`:''}</div>`}
function navigateTo(next){if(!next||next===page)return;pageHistory.push(page);page=next;render()}function goBack(){page=pageHistory.length?pageHistory.pop():'controls';render()}function render(){const names={controls:'السيطرات',management:'الإدارة والضبط',dashboard:'الرئيسية',generators:'إدارة المولدات',boards:'إدارة السيطرات',subscribers:'المشتركون',payments:'التسديدات',staff:'المستخدمون والصلاحيات',reports:'الإحصائيات',expenses:'المصروفات',settings:'الإعدادات والمزامنة',wallet:'المحفظة',printer:'الطابعة الحرارية PT_210'};$('pageTitle').textContent=names[page];$('activeGeneratorLabel').textContent=selectedGenerator==='all'?'كل المولدات':genName(selectedGenerator);document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===page));if(page!=='staff'&&!allowed('view')){$('page').innerHTML='<div class="panel">ليس لديك صلاحية عرض هذه الصفحة.</div>';return}const map={controls:controlsPage,management:managementPage,dashboard:dashboardPage,generators:generatorsPage,boards:boardsPage,subscribers:subscribersPage,payments:paymentsPage,staff:staffPage,reports:reportsPage,settings:settingsPage,wallet:walletPage,expenses:expensesPage,printer:printerPage};$('page').innerHTML=map[page]();if(!['controls','management','reports','expenses'].includes(page))$('page').innerHTML='<div style="margin:0 0 12px"><button class="secondary" data-action="page-back">← رجوع</button></div>'+ $('page').innerHTML;}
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
return title('الطابعة الحرارية PT_210','إدارة اتصال البلوتوث والطباعة')+
'<div class="panel"><h3>الطابعة المقترنة</h3><p>اختر الطابعة من الأجهزة المقترنة مسبقاً في الهاتف.</p>'+
'<button class="primary" data-action="printer-refresh">البحث عن الأجهزة المقترنة</button> '+
'<button class="secondary" data-action="printer-disconnect">قطع الاتصال</button>'+
'<p>حالة الاتصال: <b>'+(printerConnected?'متصلة':'غير متصلة')+'</b></p>'+
'<div class="table-wrap"><table><thead><tr><th>اسم الجهاز</th><th>عنوان البلوتوث</th><th>الإجراء</th></tr></thead><tbody>'+
(printerDevices.length?printerDevices.map(d=>'<tr><td>'+esc(d.name||'طابعة')+'</td><td>'+esc(d.address)+'</td><td><button class="mini" data-action="printer-connect" data-address="'+esc(d.address)+'">اتصال</button></td></tr>').join(''):'<tr><td colspan="3" class="empty">لم تُعرض أجهزة بعد. اضغط البحث.</td></tr>')+
'</tbody></table></div><p>الطابعة المختارة: '+(selected?esc(selected):'لم يتم الاختيار')+'</p>'+
'<button class="primary" data-action="printer-test">طباعة ورقة اختبار</button></div>';
}
function dashboardPage(){const ss=activeSubs(),amp=ss.reduce((a,s)=>a+Number(s.amps||0),0),due=ss.reduce((a,s)=>a+balance(s),0),paid=db.payments.filter(p=>ss.some(s=>s.id===p.subscriberId)).reduce((a,p)=>a+Number(p.amount||0),0);const rows=ss.slice(-6).reverse().map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.phone||'—')}</td><td>${genName(s.generatorId)}</td><td>${boardName(s.boardId)}</td><td>${s.amps||0}</td><td>${money(balance(s))}</td><td>${s.status==='suspended'?'<span class="status-pill suspended">معلّق</span>':balance(s)<=0?'<span class="status-pill paid">مسدد</span>':'<span class="status-pill debt">عليه مستحقات</span>'}</td></tr>`).join('');return `${title('مرحباً، '+esc(user.name),'هذه نظرة سريعة على حركة المولدات والمشتركين',allowed('add')?btn('+ إضافة مشترك','add-subscriber'): '')}<div class="stats">${stat('عدد المشتركين',ss.length,'♙','ضمن التصفية الحالية')}${stat('مجموع الأمبيرات',amp+' A','ϟ','إجمالي الأحمال المسجلة')}${stat('المبالغ المستحقة',money(due),'◷','الرصيد المتبقي')}${stat('إجمالي المقبوضات',money(paid),'د.ع','كل التسديدات المسجلة')}</div><div class="panel"><div class="panel-head"><h3>المشتركون</h3><select id="dashGen" class="filtersel"><option value="all">كل المولدات</option>${db.generators.map(g=>`<option value="${g.id}" ${selectedGenerator===g.id?'selected':''}>${esc(g.name)}</option>`).join('')}</select></div>${table(['اسم المشترك','الهاتف','المولدة','السيطرة','الأمبير','المتبقي','الحالة'],rows)}</div><div class="home-section-title">أقسام إدارة المولدة</div>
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
function walletCollections(uid){return db.payments.filter(p=>p.accountantId===uid||( !p.accountantId&&db.users.some(u=>u.id===uid&&u.name===p.by))).reduce((n,p)=>n+Number(p.amount||0),0)}function walletTransfersOut(uid){return db.walletTransfers.filter(t=>t.accountantId===uid).reduce((n,t)=>n+Number(t.amount||0),0)}function walletBalance(uid){return walletCollections(uid)-walletTransfersOut(uid)}function managementWallet(){return db.walletTransfers.reduce((n,t)=>n+Number(t.amount||0),0)}
function balance(s){const paid=db.payments.filter(p=>p.subscriberId===s.id).reduce((a,p)=>a+Number(p.amount||0),0);return Math.max(0,Number(s.previousDebt||0)+Number(s.amps||0)*Number(s.price||0)-paid)}
function generatorsPage(){let rows=db.generators.map(g=>`<tr><td>${esc(g.name)}</td><td>${esc(g.location||'—')}</td><td>${db.boards.filter(b=>b.generatorId===g.id).length}</td><td>${db.subscribers.filter(s=>s.generatorId===g.id).length}</td><td>${esc(g.notes||'—')}</td><td>${actionBtns('generator',g)}</td></tr>`).join('');return `${title('المولدات','إضافة عدة مولدات وتعديل أسمائها ومواقعها',allowed('add')?btn('+ إضافة مولدة','add-generator'): '')}<div class="panel">${table(['اسم المولدة','الموقع','عدد السيطرات','عدد المشتركين','ملاحظات','الإجراءات'],rows)}</div>`}
function boardsPage(){let rows=db.boards.map(b=>`<tr><td>${esc(b.name)}</td><td>${genName(b.generatorId)}</td><td>${esc(b.code||'—')}</td><td>${db.subscribers.filter(s=>s.boardId===b.id).length}</td><td>${actionBtns('board',b)}</td></tr>`).join('');return `${title('السيطرات','كل مولدة يمكن أن تحتوي على عدة سيطرات وقوائم مستقلة',allowed('add')?btn('+ إضافة سيطرة','add-board'): '')}<div class="panel">${table(['اسم السيطرة','المولدة التابعة','الرقم','عدد المشتركين','الإجراءات'],rows)}</div>`}
function subscribersPage(){let list=activeSubs(),q=$('subSearch')?.value?.toLowerCase()||'';list=list.filter(s=>(s.name+' '+(s.phone||'')+' '+(s.code||'')).toLowerCase().includes(q));let rows=list.map(s=>`<tr><td>${esc(s.code||'—')}</td><td><b>${esc(s.name)}</b></td><td>${esc(s.phone||'—')}</td><td>${genName(s.generatorId)}</td><td>${boardName(s.boardId)}</td><td>${s.amps} A</td><td>${money(s.price)}</td><td>${money(balance(s))}</td><td>${s.status==='suspended'?'<span class="status-pill suspended">معلّق</span>':balance(s)<=0?'<span class="status-pill paid">مسدد</span>':'<span class="status-pill debt">مستحق</span>'}</td><td><div class="row-actions">${allowed('payments')?`<button class="mini" data-action="pay" data-id="${s.id}">تسديد</button>`:''}${actionBtns('subscriber',s)}</div></td></tr>`).join('');return `${title('المشتركون','إدارة أسماء المشتركين وأرقام الجوزات والأمبيرات',allowed('add')?btn('+ إضافة مشترك','add-subscriber'): '')}<div class="panel"><div class="filters"><input id="subSearch" placeholder="بحث بالاسم أو الهاتف أو رقم الجوزة" value="${esc(q)}"><select id="subGen"><option value="all">كل المولدات</option>${db.generators.map(g=>`<option value="${g.id}" ${selectedGenerator===g.id?'selected':''}>${esc(g.name)}</option>`).join('')}</select></div>${table(['رقم الجوزة','اسم المشترك','الهاتف','المولدة','السيطرة','الأمبير','سعر الأمبير','المتبقي','الحالة','الإجراءات'],rows)}</div>`}
function paymentsPage(){let rows=db.payments.slice().reverse().map(p=>{let s=db.subscribers.find(x=>x.id===p.subscriberId);return `<tr><td>${new Date(p.date).toLocaleDateString('en-GB')}</td><td>${esc(s?.name||'مشترك محذوف')}</td><td>${money(p.amount)}</td><td>${esc(p.method||'نقداً')}</td><td>${esc(p.note||'—')}</td><td>${esc(p.by||'')}</td></tr>`}).join('');return `${title('التسديدات','سجل الدفعات والتسديدات الجزئية والكاملة') }<div class="panel">${table(['التاريخ','المشترك','المبلغ','طريقة الدفع','ملاحظات','المحاسب'],rows)}</div>`}
function staffPage(){if(user.role!=='admin'&&!allowed('staff'))return '<div class="panel">ليس لديك صلاحية إدارة المستخدمين.</div>';let rows=db.users.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.username)}</td><td>${u.role==='admin'?'<span class="tag">مدير عام</span>':'<span class="tag warn">محاسب</span>'}</td><td>${u.role==='admin'?'كامل الصلاحيات':(u.permissions||[]).length+' صلاحية'}</td><td>${u.id==='u1'?`<div class="row-actions"><button class="mini" data-action="edit-user" data-id="${u.id}">تعديل</button></div>`:actionBtns('user',u)}</td></tr>`).join('');return `${title('المستخدمون والصلاحيات','أنشئ حساباً لكل محاسب وحدد ما يمكنه عرضه أو تعديله',user.role==='admin'?btn('+ إضافة مستخدم','add-user'):'')}<div class="panel">${table(['الاسم','اسم الدخول','الدور','الصلاحيات','الإجراءات'],rows)}</div><div class="notice">تنبيه أمني: هذه النسخة التجريبية تحفظ حسابات الدخول محلياً على الجهاز. قبل استخدامها الفعلي على عدة هواتف يجب تفعيل تسجيل دخول آمن وصلاحيات على الخادم السحابي.</div>`}
function reportsPage(){const total=db.subscribers.length,amps=db.subscribers.reduce((a,s)=>a+Number(s.amps||0),0),paid=db.payments.reduce((a,p)=>a+Number(p.amount||0),0),debt=db.subscribers.reduce((a,s)=>a+balance(s),0);return `${title('التقارير','ملخص عام قابل للطباعة والتصدير',btn('طباعة التقرير','print-report','secondary')+btn('تصدير CSV','export-csv','soft-btn'))}<div class="stats">${stat('المشتركون',total,'♙')}${stat('الأمبيرات',amps+' A','ϟ')}${stat('المقبوضات',money(paid),'د.ع')}${stat('المستحقات',money(debt),'◷')}</div><div class="panel"><h3>ملخص المولدات</h3>${table(['المولدة','السيطرات','المشتركون','الأمبيرات'],db.generators.map(g=>`<tr><td>${esc(g.name)}</td><td>${db.boards.filter(b=>b.generatorId===g.id).length}</td><td>${db.subscribers.filter(s=>s.generatorId===g.id).length}</td><td>${db.subscribers.filter(s=>s.generatorId===g.id).reduce((a,s)=>a+Number(s.amps||0),0)} A</td></tr>`).join(''))}</div>`}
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
let cards=types.map(t=>'<div class="panel"><h3>'+t+'</h3><strong>'+money(db.expenses.filter(x=>x.type===t).reduce((n,x)=>n+Number(x.amount||0),0))+'</strong></div>').join('');
let rows=db.expenses.slice().reverse().map(x=>'<tr><td>'+new Date(x.date).toLocaleString('en-GB')+'</td><td>'+esc(x.type)+'</td><td>'+money(x.amount)+'</td><td>'+esc(x.note||'—')+'</td><td>'+esc(x.by||'—')+'</td></tr>').join('');
return title('المصروفات','إدارة مصروفات المولدة',btn('+ تسجيل مصروف','add-expense'))+
'<div class="grid2">'+cards+'</div><div class="panel"><h3>إجمالي المصروفات: '+money(total)+'</h3></div>'+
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
function closeModal(){$('modalRoot').innerHTML=''}function formData(e){return Object.fromEntries(new FormData(e.target).entries())}
function openEntity(type,record={}){let editing=!!record.id;let titleText=(editing?'تعديل ':'إضافة ')+({generator:'مولدة',board:'سيطرة',subscriber:'مشترك',user:'مستخدم'}[type]);let body='';if(type==='generator')body=field('اسم المولدة','name',record.name||'')+field('الموقع','location',record.location||'')+`<label class="field">ملاحظات<textarea name="notes">${esc(record.notes||'')}</textarea></label>`;if(type==='board')body=selectField('المولدة','generatorId',db.generators,record.generatorId||db.generators[0]?.id)+field('اسم السيطرة','name',record.name||'')+field('رقم السيطرة','code',record.code||'');if(type==='subscriber')body=selectField('المولدة','generatorId',db.generators,record.generatorId||db.generators[0]?.id)+selectField('السيطرة','boardId',db.boards.filter(b=>!record.generatorId||b.generatorId===record.generatorId),record.boardId||db.boards[0]?.id)+`<div class="form-grid"><label class="field">حالة الاشتراك<select name="status"><option value="active" ${record.status!=='suspended'?'selected':''}>نشط</option><option value="suspended" ${record.status==='suspended'?'selected':''}>معلّق</option></select></label>${field('اسم المشترك','name',record.name||'')}${field('رقم الجوزة','code',record.code||'')}${field('رقم الهاتف','phone',record.phone||'','tel')}${field('عدد الأمبيرات','amps',record.amps||'','number','min="0" step="0.5"')}${field('سعر الأمبير','price',record.price||'','number','min="0"')}${field('دين سابق','previousDebt',record.previousDebt||'0','number','min="0"')}</div><label class="field">العنوان / ملاحظات<textarea name="note">${esc(record.note||'')}</textarea></label>`;if(type==='user')body=`<div class="form-grid">${field('الاسم','name',record.name||'')}${field('اسم المستخدم','username',record.username||'')}${field('كلمة المرور','password',record.password||'','text')}</div><label class="field">الدور<select name="role"><option value="accountant" ${record.role==='accountant'?'selected':''}>محاسب</option><option value="viewer" ${record.role==='viewer'?'selected':''}>مشاهد</option></select></label><h4>الصلاحيات</h4><div class="permission-grid">${PERMS.map(([p,l])=>`<label class="checkline"><input type="checkbox" name="permissions" value="${p}" ${(record.permissions||['view','payments','reports']).includes(p)?'checked':''}>${l}</label>`).join('')}</div>`;
 modal(titleText,`<div class="form-grid">${body}</div>`);$('editForm').onsubmit=e=>{e.preventDefault();let d=formData(e);if(type==='user')d.permissions=[...e.target.querySelectorAll('[name="permissions"]:checked')].map(x=>x.value);if(type==='subscriber'){d.amps=+d.amps;d.price=+d.price;d.previousDebt=+d.previousDebt; if(!d.code)d.code=String(db.subscribers.length+1).padStart(3,'0')}if(editing){Object.assign(record,d);log('تعديل',titleText+': '+(record.name||record.username))}else{d.id=id();if(type==='generator')db.generators.push(d);if(type==='board')db.boards.push(d);if(type==='subscriber')db.subscribers.push(d);if(type==='user'){if(db.users.some(u=>u.username===d.username)){toast('اسم المستخدم موجود مسبقاً');return}d.role=d.role||'accountant';db.users.push(d)}log('إضافة',titleText+': '+(d.name||d.username))}save();closeModal();render();toast('تم الحفظ بنجاح')};}
function pay(id0){let s=db.subscribers.find(x=>x.id===id0);if(!s)return;modal('تسجيل تسديد',`<p><b>${esc(s.name)}</b> — الرصيد المتبقي: ${money(balance(s))}</p>${field('المبلغ المستلم','amount',balance(s),'number','min="1" required')}${field('طريقة الدفع','method','نقداً') }<label class="field">ملاحظات<textarea name="note"></textarea></label>`,'تسجيل وطباعة وصل');$('editForm').onsubmit=e=>{e.preventDefault();let d=formData(e);d.amount=Number(d.amount);if(d.amount<=0){toast('أدخل مبلغاً صحيحاً');return}let p={id:id(),subscriberId:s.id,amount:d.amount,method:d.method,note:d.note,date:new Date().toISOString(),by:user.name,accountantId:user.id,accountantName:user.name,receiptNo:++db.receiptCounter};db.payments.push(p);log('تسديد',s.name+' — '+money(p.amount));save();closeModal();render();receipt(p,s)}}
async function receipt(p,s){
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
  await bt.print({data:lines.join('\\n')+'\\n\\n\\n'});
  db.receiptPrintCounter=Number(db.receiptPrintCounter||0)+1;
  save();
  toast('تم إرسال وصل التسديد إلى الطابعة');
 }catch(err){
  printerConnected=false;
  toast('تم حفظ التسديد، لكن تعذرت الطباعة: '+(err?.message||err));
 }
}
function del(type,id0){let collection={generator:'generators',board:'boards',subscriber:'subscribers',user:'users'}[type],item=db[collection].find(x=>x.id===id0);if(!item)return;if(type==='generator'&&(db.boards.some(x=>x.generatorId===id0)||db.subscribers.some(x=>x.generatorId===id0))){toast('لا يمكن حذف مولدة مرتبطة بسيطرات أو مشتركين');return}if(type==='board'&&db.subscribers.some(x=>x.boardId===id0)){toast('لا يمكن حذف سيطرة تحتوي مشتركين');return}if(type==='user'&&item.id==='u1'){toast('لا يمكن حذف المدير الأساسي');return}if(!confirm('هل أنت متأكد من الحذف؟'))return;db[collection]=db[collection].filter(x=>x.id!==id0);if(type==='subscriber')db.payments=db.payments.filter(p=>p.subscriberId!==id0);log('حذف',item.name||item.username);save();render();toast('تم الحذف')}
async function printerAction(action,address){
const bt=window.BluetoothPrinter;
if(!bt){toast('إضافة الطابعة غير متاحة');return}
try{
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
save();render();toast('تم الاتصال بالطابعة');
}
if(action==='printer-disconnect'){
await bt.disconnect();
printerConnected=false;render();toast('تم قطع اتصال الطابعة');
}
if(action==='printer-test'){
if(!db.settings.printerAddress){toast('اختر الطابعة واتصل بها أولاً');return}
if(!printerConnected){await bt.connect({address:db.settings.printerAddress});printerConnected=true}
await bt.print({data:'PT_210 TEST PRINT\\nGenerator Management\\n\\n\\n'});
save();render();toast('تم إرسال ورقة الاختبار للطابعة');
}
}catch(err){printerConnected=false;toast('تعذر تنفيذ أمر الطابعة: '+(err?.message||err))}
}
$('page').addEventListener('click',e=>{let back=e.target.closest('[data-action="page-back"]');if(back){goBack();return}let jump=e.target.closest('[data-page-jump]');if(jump){navigateTo(jump.dataset.pageJump);return}let b=e.target.closest('[data-action]');if(!b)return;let a=b.dataset.action,id0=b.dataset.id;if(a.startsWith('printer-')){printerAction(a,b.dataset.address);return}if(a==='add-generator'||a==='add-board'||a==='add-subscriber'||a==='add-user'){if(!allowed('add')&&a!=='add-user'){toast('لا تملك صلاحية الإضافة');return}if(a==='add-user'&&user.role!=='admin'){toast('هذه الصلاحية للمدير فقط');return}let t=a.replace('add-','');if((t==='board'||t==='subscriber')&&!db.generators.length){toast('أضف مولدة أولاً');return}if(t==='subscriber'&&!db.boards.length){toast('أضف سيطرة أولاً');return}openEntity(t);return}if(a.startsWith('edit-')){if(!allowed('edit'))return;let t=a.slice(5),col={generator:'generators',board:'boards',subscriber:'subscribers',user:'users'}[t];if(t==='user'&&user.role!=='admin')return;openEntity(t,db[col].find(x=>x.id===id0));return}if(a.startsWith('delete-')){if(!allowed('delete'))return;let t=a.slice(7);if(t==='user'&&user.role!=='admin')return;del(t,id0);return}if(a==='pay'){if(!allowed('payments'))return;pay(id0)}if(a==='wallet-transfer'){transferWallet(id0);return}if(a==='add-expense'){addExpense();return}if(a==='backup')backup();if(a==='export-csv')csv();if(a==='print-report')window.print();if(a==='save-settings'){db.settings.companyName=$('companyName').value.trim()||'إدارة المولدة';log('إعدادات','تعديل اسم النشاط');save();toast('تم حفظ الاسم')}});
$('page').addEventListener('input',e=>{if(e.target.id==='subSearch'){let pos=e.target.selectionStart;render();let el=$('subSearch');el.focus();el.setSelectionRange(pos,pos)}});$('page').addEventListener('change',e=>{if(e.target.id==='subGen'||e.target.id==='dashGen'){selectedGenerator=e.target.value;render()}if(e.target.id==='restoreFile'){let f=e.target.files[0];if(!f)return;let r=new FileReader();r.onload=()=>{try{let d=JSON.parse(r.result);if(!d.generators||!d.subscribers||!d.users)throw Error();if(confirm('سيتم استبدال البيانات الحالية. هل تريد المتابعة؟')){db=d;save();render();toast('تمت استعادة النسخة')}}catch{toast('ملف النسخة غير صالح')}};r.readAsText(f)}});
function backup(){const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='backup-generator-'+new Date().toISOString().slice(0,10)+'.json';a.click();URL.revokeObjectURL(a.href);toast('تم تجهيز النسخة الاحتياطية')}
function csv(){let rows=[['رقم الجوزة','الاسم','الهاتف','المولدة','السيطرة','الأمبير','سعر الأمبير','الرصيد'],...db.subscribers.map(s=>[s.code,s.name,s.phone,genName(s.generatorId),boardName(s.boardId),s.amps,s.price,balance(s)])];let text='\ufeff'+rows.map(r=>r.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\n');let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));a.download='subscribers.csv';a.click();URL.revokeObjectURL(a.href)}
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
})();
