const $ = selector => document.querySelector(selector)
const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]))
const demo = {
  name: 'Mua hàng & thanh toán',
  source: `Nhân viên mua hàng lập đơn đặt hàng theo nhà cung cấp và số lượng.
Trưởng phòng duyệt đơn trên 20 triệu đồng trước khi gửi cho nhà cung cấp.
Thủ kho ghi nhận số lượng thực nhận, kể cả khi giao thiếu.
Kế toán đối chiếu hóa đơn với đơn đặt hàng và phiếu nhập kho.
Kế toán chỉ thanh toán khi ba chứng từ khớp nhau.`
}
const rental = {name: 'Quản lý dãy trọ', source: `Chủ trọ ghi chỉ số điện cho từng phòng.
Chủ trọ lập phiếu tiền phòng gồm tiền nước, Wi-Fi, rác và điện.
Khách thuê có thể thanh toán tiền mặt hoặc chuyển khoản.
Chủ trọ cho phép thanh toán nhiều lần và theo dõi số nợ còn lại.`}
const tabs = ['Sơ đồ nghiệp vụ','Yêu cầu','Dữ liệu','Bản mẫu','Kiểm thử','Thay đổi']
const modal = $('#modal')
let project, head, previous, tab = 0, selected = 0, graph = 0, zoom = 1, timer
function notify(text) {
  clearTimeout(timer)
  $('#message').hidden = false
  $('#message').textContent = text
  timer = setTimeout(() => $('#message').hidden = true, 5500)
}
async function api(path, data) {
  const res = await fetch('/api/'+path, !data ? {} : data instanceof FormData
    ? {method:'POST',body:data}
    : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  const out = await res.json()
  if (!res.ok) throw new Error(typeof out.detail === 'string' ? out.detail : 'Dữ liệu chưa hợp lệ. Kiểm tra các trường và giới hạn độ dài.')
  return out
}
function popup(title, content) {
  modal.innerHTML = `<div class="bar"><h2>${esc(title)}</h2><button data-close aria-label="Đóng">×</button></div>${content}<p class="error" role="alert"></p>`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
async function load(pid, version=0) {
  let projects = await api('projects')
  if (!projects.length) {
    projects = [await api('projects/0', await api('preview', demo))]
  }
  head = projects.find(p => p.project === pid) ?? projects[0]
  project = await api(`projects/${head.project}?v=${version}`)
  previous = project.version > 1 ? await api(`projects/${head.project}?v=${project.version-1}`) : null
  $('#projects').innerHTML = projects.map(p => `<option value="${p.project}" ${p.project===head.project?'selected':''}>${esc(p.name)}</option>`).join('')
  selected = Math.min(selected, project.rows.length-1)
  render()
}
async function save(draft, next=tab) {
  const saved = await api('projects/'+draft.project, draft)
  modal.close()
  tab = next
  await load(saved.project)
  notify(`Đã lưu phiên bản ${saved.version}`)
}
const idTag = r => `<code>${esc(r.id)}</code>`
const progress = r => `<span class="tag ${r.approved?'pass':''}">${r.approved?'Đã duyệt':'Bản nháp'}</span>`
const old = () => project.version !== head.version
function render() {
  const {rows, name, version, stamp} = project
  const approved = rows.filter(r=>r.approved).length
  const totalTests = rows.reduce((s,r)=>s+r.tests.length,0)
  $('#app').innerHTML = `
  <section class="bar intro"><div><div class="kicker">Hồ sơ nghiệp vụ <span>/</span> ${new Date(stamp.replace(' ','T')+'Z').toLocaleDateString('vi-VN')}</div>
  <h1>${esc(name)}</h1><div class="metrics"><b>${approved}/${rows.length}</b> đã duyệt <i><i style="width:${100*approved/rows.length}%"></i></i> · ${new Set(rows.map(r=>r.actor)).size} vai trò · ${totalTests} ca kiểm thử</div></div>
  <div class="tools"><select id="v" aria-label="Phiên bản">${Array.from({length:head.version},(_,i)=>`<option ${version===head.version-i?'selected':''} value="${head.version-i}">Bản ${head.version-i}</option>`).join('')}</select>
  ${old()?'<button id="latest">Về bản mới</button>':'<button id="source">Sửa đầu vào</button>'}
  <a class="btn accent" href="/api/projects/${head.project}/bundle?v=${version}">↓ Xuất hồ sơ</a></div></section>
  <nav>${tabs.map((t,i)=>`<button data-tab="${i}" class="${tab===i?'active':''}">${t}${i===1?` <small>${rows.length}</small>`:''}</button>`).join('')}</nav>
  ${old()?'<p class="notice">Đang xem bản cũ. Để chỉnh sửa, hãy về phiên bản mới nhất.</p>':''}
  <section class="work">${[diagram,requirements,entities,prototype,tests,diffView][tab]()}</section>
  <footer>ArchitectAI <span>SQLite · ${rows.length} yêu cầu</span></footer>`
  $('#v').onchange = e => load(head.project, +e.target.value)
  const active = $('.active')
  if (active) $('nav').scrollLeft = active.offsetLeft - $('nav').offsetLeft - 16
}
function inspector(r) {
  return `<aside class="panel"><div class="bar">${idTag(r)} ${progress(r)} <span class="muted">${esc(r.priority)}</span></div>
  <h2>${esc(r.title)}</h2><p>${esc(r.story)}</p>
  <h4>Trích lời người dùng</h4><blockquote>${esc(r.quote)}</blockquote>
  <h4>Điều kiện nghiệm thu</h4><ul>${r.acceptance.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
  <div class="tools"><button data-tab="2">${esc(r.entity)}</button><button data-tab="4">${r.tests.length} ca kiểm thử ↗</button></div>
  <details><summary>Cần làm rõ (${r.questions.length})</summary>${r.questions.map(q=>`<p>${esc(q)}</p>`).join('')}</details>
  ${old()?'':'<button id="review">✧ Đề xuất khác · Qwen trên máy</button>'}
  ${old()?'':`<div class="tools actions"><button id="edit">Chỉnh sửa</button><button class="ink" id="approve">${r.approved?'Bỏ duyệt':'✓ Duyệt yêu cầu'}</button></div>`}</aside>`
}
function diagram() {
  const {rows} = project
  const use = graph === 1
  const steps = rows.map((r,i)=>`<div class="step ${i===selected?'selected':''}">
    <button class="actor" data-row="${i}"><span>${esc(r.actor)}</span></button>
    <button data-row="${i}" class="node ${r.approved?'done':''}">${idTag(r)}<b>${esc(r.title)}</b></button>
    <button class="entity" data-row="${i}">${esc(r.entity)}</button></div>`).join('')
  return `<div class="split"><section class="blueprint"><div class="bar">
    <div class="toggle"><button data-mode="0" class="${use?'':'on'}">Hoạt động</button><button data-mode="1" class="${use?'on':''}">Use case</button></div>
    <div class="tools"><button data-zoom="-1" aria-label="Thu nhỏ">−</button>${Math.round(zoom*100)}%<button data-zoom="1" aria-label="Phóng to">+</button></div></div>
    <div class="canvas"><div class="map ${use?'use':''}" style="zoom:${zoom}">
    <div class="legend"><span>Vai trò</span><span>${use?'Ca sử dụng':'Hoạt động'}</span><span>Dữ liệu</span></div>
    ${use?'':'<div class="start"></div>'}${steps}${use?'':'<div class="finish"></div>'}</div></div>
    <div class="note">◇ &nbsp; ${use?'Chọn một ca để xem nguồn và tiêu chí.':'Luồng đề xuất theo thứ tự lời kể, chưa xác nhận nhánh rẽ.'}</div></section>${inspector(rows[selected])}</div>`
}
function requirements() {
  return `<div class="split"><div class="panel"><h2>Danh sách yêu cầu</h2>${project.rows.map((r,i)=>`
    <button data-row="${i}" class="req ${i===selected?'chosen':''}">${idTag(r)}<span><b>${esc(r.title)}</b><small>${esc(r.actor)} · ${esc(r.screen)}</small></span>${progress(r)}</button>`).join('')}</div>${inspector(project.rows[selected])}</div>`
}
function entities() {
  const tables = new Map()
  for (const r of project.rows) {
    if (!tables.has(r.entity)) tables.set(r.entity,new Set())
    r.fields.forEach(f=>tables.get(r.entity).add(f))
  }
  return `<h2>Cấu trúc dữ liệu đề xuất</h2><p>Chọn mã yêu cầu để truy về nguồn. Tải tệp SQL trong “Xuất hồ sơ”.</p><div class="grid">
  ${[...tables].map(([table,fields])=>`<article class="panel"><h3>${esc(table)}</h3>
  <p class="field"><b>id</b><code>PK</code></p>${[...fields].map(f=>`<p class="field">${esc(f)}</p>`).join('')}
  ${project.rows.map((r,i)=>r.entity===table?`<button data-jump="${i}">${idTag(r)}</button>`:'').join(' ')}</article>`).join('')}</div>`
}
function prototype() {
  const r = project.rows[selected]
  return `<div class="split"><div class="panel"><div class="bar"><h2>Bản mẫu tương tác</h2>${idTag(r)}</div>
    <p>Thử nhập dữ liệu. Không ghi vào hồ sơ hay thực hiện giao dịch.</p>
    <select id="screen" aria-label="Màn hình">${project.rows.map((item,i)=>`<option value="${i}" ${selected===i?'selected':''}>${item.id} · ${esc(item.screen)}</option>`).join('')}</select>
    <form class="mock" id="mock"><h4>${esc(r.actor)}</h4><h2>${esc(r.screen)}</h2>
    ${r.fields.map(f=>`<label>${esc(f.replaceAll('_',' '))}<input required placeholder="Nhập giá trị thử"></label>`).join('')}
    <button class="ink">Xem lại dữ liệu</button><output></output></form></div>${inspector(r)}</div>`
}
function tests() {
  return `<div class="panel"><h2>Kịch bản nghiệm thu</h2><p>Đối chiếu từng ca với yêu cầu nguồn. Dùng tệp Excel trong hồ sơ để ghi kết quả chạy thực tế.</p>
    ${project.rows.map((r,i)=>`<details ${i===selected?'open':''}><summary>${idTag(r)} ${esc(r.title)} (${r.tests.length})</summary>
    ${r.tests.map((t,n)=>`<article class="case"><b>TC-${r.id}-${n+1}</b><p>Cho trước: ${esc(t.given)}</p><p>Khi: ${esc(t.when)}</p><p>Mong đợi: ${esc(t.then)}</p></article>`).join('')}
    <button data-jump="${i}">Về yêu cầu ↗</button></details>`).join('')}</div>`
}
function changes(before,after) {
  const original = new Map(before.map(r=>[r.id,r]))
  const affected = []
  for (const r of after) {
    const prior = original.get(r.id)
    original.delete(r.id)
    if (JSON.stringify(prior) === JSON.stringify(r)) continue
    const pairs = [...new Set([prior?.entity, r.entity].filter(Boolean))]
    const impacts = after.filter(x=>x.id!==r.id && (pairs.includes(x.entity)||x.screen===r.screen||x.screen===prior?.screen))
    const statusOnly = prior && JSON.stringify({...prior,approved:r.approved})===JSON.stringify(r)
    affected.push(`<article class="delta">${idTag(r)} <b>${!prior?'Thêm':statusOnly?(r.approved?'Đã duyệt':'Bỏ duyệt'):'Sửa'} · ${esc(r.title)}</b>
      ${prior && prior.quote!==r.quote?`<p><del>${esc(prior.quote)}</del></p>`:''}
      <p>${esc(r.quote)}</p>
      ${!statusOnly?`<p>Kiểm lại: ${esc(r.screen)} · ${esc(pairs.join(' → '))} · ${r.tests.length} ca${impacts.length?' · Dùng chung: '+impacts.map(x=>x.id).join(', '):''}</p>`:''}</article>`)
  }
  for (const r of original.values()) affected.push(`<article class="delta">Bỏ ${idTag(r)} <del>${esc(r.quote)}</del><p>Rà lại ${esc(r.entity)} · ${esc(r.screen)} · ${r.tests.length} ca</p></article>`)
  return affected.join('') || '<p>Không thay đổi yêu cầu.</p>'
}
function diffView() {
  return `<div class="panel"><h2>${previous?`Bản ${previous.version} → ${project.version}`:'Phiên bản đầu tiên'}</h2>${changes(previous?.rows??[],project.rows)}</div>`
}
function inputPanel(fresh) {
  popup(fresh?'Tạo dự án':'Cập nhật lời kể',`<form id="brief"><label>Tên dự án<input required maxlength="100" name="name" value="${fresh?'':esc(project.name)}"></label>
  <label>Lời kể hoặc biên bản<textarea required name="source" minlength="5" maxlength="16000" rows="9" placeholder="Mỗi dòng một việc. Ví dụ: Kế toán đối chiếu hóa đơn với phiếu nhập kho.">${fresh?'':esc(project.source)}</textarea></label>
  <div class="tools"><label class="btn">↑ Âm thanh / TXT<input id="file" type="file" hidden accept="audio/*,.txt"></label>
  ${fresh?'<button type="button" id="example">Mẫu nhà trọ</button>':''}</div>
  <p id="hint">Whisper nhận giọng Việt trên máy. Đọc lại trước khi phân tích.</p>
  <button class="accent">Phân tích yêu cầu →</button></form>`)
  const form = $('#brief')
  if (fresh) $('#example').onclick = () => {
    form.elements.name.value = rental.name
    form.elements.source.value = rental.source
  }
  $('#file').onchange = async event => {
    const file = event.target.files[0]
    if (!file) return
    const hint = $('#hint'), data = new FormData()
    data.append('file',file)
    hint.textContent = 'Đang đọc trên máy…'
    try {
      const text = file.name.endsWith('.txt') ? await file.text() : (await api('transcribe',data)).source
      if (!text.trim()) throw new Error('Không nghe rõ. Hãy thử lại.')
      form.elements.source.value = [form.elements.source.value,text].filter(Boolean).join('\n')
      hint.textContent = 'Đã nối nội dung vào cuối. Hãy kiểm tra tên và con số.'
    } catch(e) { hint.textContent=e.message }
  }
  form.onsubmit = async event => {
    event.preventDefault()
    const draft = await api('preview?pid='+(fresh?0:head.project),Object.fromEntries(new FormData(form)))
    if (!fresh && draft.base!==head.version) throw new Error('Phiên bản đã thay đổi. Tải lại trang.')
    popup('Xem trước · '+draft.rows.length+' yêu cầu',`<p>Kiểm tra liên kết nguồn trước khi lưu. Câu đổi nội dung sẽ về bản nháp.</p>
      ${changes(fresh?[]:project.rows,draft.rows)}<div class="tools bottom"><button id="back">Quay lại</button><button id="accept" class="accent">Lưu phiên bản</button></div>`)
    $('#back').onclick = () => {
      inputPanel(fresh)
      $('#brief').elements.name.value = draft.name
      $('#brief').elements.source.value = draft.source
    }
    $('#accept').onclick = async e => {
      e.target.disabled = true
      try { selected=0; await save(draft, fresh?0:5) } finally { e.target.disabled=false }
    }
  }
}
function edit(r) {
  popup('Sửa '+r.id, `<form id="edit-form">${Object.entries({title:'Tiêu đề',actor:'Vai trò',screen:'Màn hình',story:'User story',acceptance:'Nghiệm thu · mỗi dòng một ý',questions:'Câu hỏi · mỗi dòng một ý'}).map(([k,label])=>
    `<label>${label}<textarea rows="${['story','acceptance','questions'].includes(k)?3:1}" name="${k}" ${k==='questions'?'':'required'}>${esc([].concat(r[k]).join('\n'))}</textarea></label>`).join('')}
    <label>Ưu tiên<select name="priority">${['Must','Should','Could'].map(k=>`<option ${k===r.priority?'selected':''}>${k}</option>`).join('')}</select></label>
    <h4>Ca kiểm thử</h4>${r.tests.map((t,i)=>Object.entries(t).map(([k,v])=>`<label>${i+1} · ${k}<textarea name="${i}-${k}" rows="2" required>${esc(v)}</textarea></label>`).join('')).join('')}
    <button class="ink">Lưu bản nháp</button></form>`)
  $('#edit-form').onsubmit = e => {
    e.preventDefault()
    const values = Object.fromEntries(new FormData(e.target))
    const row = structuredClone(r)
    for (const key of ['title','actor','screen','story','priority']) row[key]=values[key]
    for (const key of ['questions','acceptance']) row[key]=values[key].split('\n').filter(s=>s.trim())
    row.tests.forEach((t,i)=>Object.keys(t).forEach(k=>t[k]=values[`${i}-${k}`]))
    return replace({...row,approved:false})
  }
}
function replace(row) {
  return save({...project,base:head.version,rows:project.rows.map(r=>r.id===row.id?row:r)})
}
document.onclick = async e => {
  const b = e.target.closest('button')
  if (!b || !project) return
  const d = b.dataset, r = project.rows[selected]
  if ('close' in d) return modal.close()
  if (b.id==='create'||b.id==='source') return inputPanel(b.id==='create')
  if (b.id==='edit') return edit(r)
  if (b.id==='approve') return replace({...r,approved:!r.approved})
  if (b.id==='latest') return load(head.project)
  if (b.id==='review') {
    b.disabled=true
    b.textContent='Qwen đang phân tích trên máy…'
    try {
      const {test, ...draft} = await api('critique',r)
      if (!b.isConnected || modal.open) return
      popup('Đề xuất · '+r.id, `<blockquote>${esc(r.quote)}</blockquote>
        <p>${esc(draft.story)}</p><h4>Nghiệm thu</h4>${draft.acceptance.map(x=>`<p>${esc(x)}</p>`).join('')}
        <h4>Cần hỏi lại</h4>${draft.questions.map(x=>`<p>${esc(x)}</p>`).join('')}
        <h4>Ca bổ sung</h4><p>${esc(test.given)} → ${esc(test.when)} → ${esc(test.then)}</p>
        <p class="notice">Kiểm tra kỹ con số và điều kiện. Mở trình sửa để thay story, tiêu chí, câu hỏi và thêm ca mới. Chưa ghi vào sổ.</p>
        <button id="apply" class="ink">Đưa vào bản nháp</button>`)
      $('#apply').onclick = () => edit({...r,...draft,tests:[...r.tests,test]})
    } finally { b.disabled=false;b.textContent='✧ Đề xuất khác · Qwen trên máy' }
    return
  }
  const canvas = $('.canvas')
  if ('tab' in d) tab=+d.tab
  else if ('row' in d) selected=+d.row
  else if ('mode' in d) graph=+d.mode
  else if ('jump' in d) {tab=1; selected=+d.jump}
  else if ('zoom' in d) zoom=Math.min(1.5,Math.max(.5,zoom+.1*Number(d.zoom)))
  else return
  const y = canvas?.scrollTop, x = canvas?.scrollLeft
  render()
  if (canvas && $('.canvas')) $('.canvas').scrollTo(x,y)
  if ('row' in d && innerWidth<850) $('aside').scrollIntoView({behavior:'smooth'})
}
document.onchange = e => {
  if (e.target.id==='projects') {selected=tab=0; load(+e.target.value)}
  if (e.target.id==='screen') {selected=+e.target.value;render()}
}
document.onsubmit = e => {
  if (e.target.id!=='mock') return
  e.preventDefault()
  $('output').textContent = [...e.target.querySelectorAll('input')].map(x=>`${x.parentNode.textContent}: ${x.value}`).join('\n')
}
window.onunhandledrejection = e => {
  if (modal.open) $('.error').textContent=e.reason.message
  else notify(e.reason.message)
}
load()
