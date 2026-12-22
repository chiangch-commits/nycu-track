'use strict';
const $=id=>document.getElementById(id), opt=(a)=>a.map(x=>Array.isArray(x)?x:[x,x]);
const select=(id,label,options,value)=>({id,label,options:opt(options),value});
const num=(id,label,value,min,max,step=.01)=>({id,label,value,min,max,step});
const rules={women:{gap:8.5,first:13,last:10.5},men:{gap:9.14,first:13.72,last:14.02},long:{gap:35,first:45,last:40}};
const f=(v,n=2)=>Number(v).toFixed(n);
const metric=(label,value)=>'<div class="metric">'+label+'<strong>'+value+'</strong></div>';
const metrics=(...items)=>'<div class="metrics">'+items.map(x=>metric(...x)).join('')+'</div>';
const note=s=>'<p class="note">'+s+'</p>';
const chart1Reductions = [0, 0.32, 0.64, 0.96];
const chart1FiveStepSpacing = {
  men: [13.00, 12.47, 11.93, 11.40],
  women: [12.00, 11.47, 10.93, 10.40]
};
// Table 1 values in inches: height, take-off range, landing range.
const clearanceByHeight = {
  men: [
    [63, [89, 93], [33, 39]],
    [65, [88, 92], [36, 39]],
    [67, [87, 91], [39, 45]],
    [69, [86, 90], [42, 51]],
    [71, [85, 89], [45, 56]],
    [73, [84, 88], [46, 48]],
    [75, [82, 87], [44, 51]],
    [77, [82, 86], [42, 54]]
  ],
  women: [
    [63, [77, 81], [33, 39]],
    [65, [76, 80], [36, 42]],
    [67, [75, 79], [39, 45]],
    [69, [74, 78], [42, 51]],
    [71, [72, 77], [45, 53]],
    [72, [70, 75], [48, 54]]
  ]
};
const clearanceHeightCm = row => Math.round(row[0] * 254) / 100;
const clearanceRange = range => range.map(inches => f(inches * 0.0254)).join('–') + ' m';
const clearanceMidpoint = ([low, high]) => f((low + high) * 0.0127);
function nearestClearanceRow(gender, height) {
  return clearanceByHeight[gender].reduce((best, row) =>
    Math.abs(clearanceHeightCm(row) - height) < Math.abs(clearanceHeightCm(best) - height) ? row : best
  );
}
function clearanceReference(gender, height) {
  const group = clearanceByHeight[gender];
  const selected = nearestClearanceRow(gender, height);
  const outsideTable = height < Math.round(clearanceHeightCm(group[0])) ||
    height > Math.round(clearanceHeightCm(group.at(-1)));
  const heading = outsideTable ? '身高超出表列範圍，顯示最近級距 ' : '對照身高 ';
  const groupName = gender === 'men' ? '男子' : '女子';
  const rows = group.map(row => {
    return '<tr><th scope="row">' + f(clearanceHeightCm(row), 1) +
      (row === selected ? '（目前對照）' : '') + '</th><td>' +
      clearanceRange(row[1]) + '</td><td>' + clearanceRange(row[2]) + '</td></tr>';
  });
  return '<p><strong>' + heading + f(clearanceHeightCm(selected), 1) + ' cm</strong>｜建議起跨 ' +
    clearanceRange(selected[1]) + '｜建議落地 ' + clearanceRange(selected[2]) +
    '</p><details><summary>查看' + groupName + '組身高對照表</summary><div class="scroll">' +
    '<table><thead><tr><th scope="col">身高（cm）</th><th scope="col">起跨</th><th scope="col">落地</th></tr></thead><tbody>' +
    rows.join('') + '</tbody></table></div></details>';
}
function applyClearanceSuggestion() {
  if (!$('height').validity.valid) return;
  const [, takeoff, landing] = nearestClearanceRow($('gender').value, Number($('height').value));
  $('takeoff').value = clearanceMidpoint(takeoff);
  $('landing').value = clearanceMidpoint(landing);
}
const shortHurdleModes = [3, 5].flatMap(steps => chart1Reductions.map((reduction, level) => ({
  value: steps + '-' + reduction,
  label: steps + ' 步｜3 步基準' + (reduction === 0 ? '不縮短' : '縮短 ' + f(reduction) + ' m'),
  steps,
  level,
  reduction
})));
const modes=[
{
  tab: '01 短欄間距',
  title: '100 / 110m 短欄步點規劃',
  desc: '選擇組別並輸入身高，系統會帶入最近級距的起跨與落地中點，可依實測修改。3 步與 5 步欄距採文獻 Chart 1，縮短量以 3 步基準欄距計。',
  fields: [
    select('gender', '組別', [['women', '女子 100mH'], ['men', '男子 110mH']], 'women'),
    num('height', '身高（cm）', 165, 120, 220, 0.1),
    select('shortHurdleMode', '欄間步數與欄距模式',
      shortHurdleModes.map(({ value, label }) => [value, label]), '3-0'),
    num('takeoff', '起跨距離（m）', 2, 0.5, 3.5),
    num('landing', '落地距離（m）', 1, 0.2, 2.5)
  ],
  run(v) {
    const { steps, reduction, level } = shortHurdleModes.find(({ value }) => value === v.shortHurdleMode);
    const threeStepSpacing = rules[v.gender].gap - reduction;
    const spacing = steps === 5 ? chart1FiveStepSpacing[v.gender][level] : threeStepSpacing;
    const clearance = v.takeoff + v.landing;
    const averageStep = (spacing - clearance) / steps;
    if (averageStep <= 0) throw Error('起跳與落地距離總和須小於設定欄距。');

    const markers = Array.from({ length: steps }, (_, i) => {
      const step = i + 1;
      const label = step === steps ? '第 ' + step + ' 步（起跳點）' : '第 ' + step + ' 步';
      return label + ' ' + f(v.landing + averageStep * step) + ' m';
    });

    return clearanceReference(v.gender, v.height) + metrics(
      ['3 步基準欄距', f(threeStepSpacing) + ' m'],
      [steps + ' 步設定欄距', f(spacing) + ' m'],
      ['平均步長', f(averageStep) + ' m'],
      ['起跳位置', f(spacing - v.takeoff) + ' m']
    ) + '<p>自上一欄起算：落地點 ' + f(v.landing) + ' m ｜ ' + markers.join(' ｜ ') + '</p>'
      + note('平均步長 =（表列設定欄距 − 起跳與落地距離總和）÷ 欄間步數。選手實測的起跳與落地距離用來估算步點。')
      + '<p>訓練法來源：<a href="https://coachesinsider.com/track-x-country/high-hurdles-a-methodical-approach-for-developing-high-hurdles-article/">Karim Abdel Wahab，〈A Methodical Approach for Developing High Hurdles〉</a>（Chart 1、Table 1）。表列距離可作為訓練起點，請依選手實測調整。</p>';
  }
},
{tab:'02 長欄調整',title:'400mH 訓練欄距調整',desc:'以速度比例及步數比例估算間距，假設步頻穩定。',fields:[num('speed','比賽速度（%）',100,50,110,1),num('target','目標步數',15,9,21,1),num('current','目前步數',15,9,21,1)],run(v){let d=35*v.speed/100*v.target/v.current;return metrics(['估算訓練欄距',f(d)+' m'],['相對標準欄距',f(d-35)+' m'])+note('公式：35 × 速度比例 × 目標步數 / 目前步數。此為簡化訓練假設，不是原站校正模型。');}},
{tab:'03 成績預估',title:'400m 平跑與跨欄成績情境',desc:'以個別選手歷次測驗得到的跨欄秒差設定預估區間。',fields:[select('gender','組別',[['men','男子'],['women','女子']],'men'),num('flat','400m 平跑（秒）',55,30,150),select('pattern','欄間策略',['14→15 步','全程15步','15→16 步','全程16步','16→17 步'],'全程15步'),num('low','最小跨欄秒差（示例）',3.5,0,40),num('high','最大跨欄秒差（示例）',4.5,0,40)],run(v){if(v.low>v.high)throw Error('最小秒差不可大於最大秒差。');return metrics(['情境完賽區間',f(v.flat+v.low)+'–'+f(v.flat+v.high)+' s'],['戰術記錄',v.pattern])+note('秒差由教練輸入，預設值僅作操作示例。性別與步數為記錄欄位，不自動套用未驗證常模。');}},
{tab:'04 Touchdown',title:'400mH Touchdown 分段配速',desc:'依45 / 35 × 9 / 40公尺標準距離，設定後段速度衰減比例，產生目標時間分配。',fields:[select('category','組別',['大學男子','大學女子','高中男子','高中女子','國中男子','國中女子'],'大學男子'),num('goal','目標完賽（秒）',55,35,150),num('fade','末段相對首段時間倍率增幅（%）',20,0,80,1),num('steps','目標欄間步數',15,9,21,1)],run(v){const ds=[45,...Array(9).fill(35),40],weights=ds.map((d,i)=>d*(1+v.fade/100*i/10)*(i===0?1.12:1)),sum=weights.reduce((a,b)=>a+b,0),times=weights.map(w=>v.goal*w/sum);let dist=0,t=0,half=0;rows=times.map((s,i)=>{if(dist<200)half+=s*Math.min(ds[i],200-dist)/ds[i];dist+=ds[i];t+=s;return [i===0?'起跑至 H1':i===10?'H10 至終點':'H'+i+' 至 H'+(i+1),dist,i===0||i===10?'—':v.steps,f(s,3),f(t),i===0?'—':f(t-times[0])];});const gap=times.slice(1,10);return metrics(['首欄',f(times[0])+' s'],['九段欄間',f(gap.reduce((a,b)=>a+b,0))+' s'],['最後40m',f(times[10])+' s'],['前後200m差',f(v.goal-2*half)+' s'],['欄間極差',f(Math.max(...gap)-Math.min(...gap),3)+' s'])+'<div class="scroll"><table><thead><tr>'+['區段','累積距離(m)','步數','區段秒數','累積秒數','首欄後累積'].map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+note('使用距離與線性衰減權重分配目標總時間，首段權重乘1.12。此為規劃情境，非實測 touchdown；起落地偏移及組別差異未建模。');}}
];
let active=0,rows=[],cache=modes.map(()=>({}));function show(i){active=i;const m=modes[i];$('tabs').innerHTML=modes.map((x,j)=>'<button type="button" class="'+(j===i?'active':'')+'" aria-pressed="'+(j===i)+'" data-i="'+j+'">'+x.tab+'</button>').join('');$('title').textContent=m.title;$('description').textContent=m.desc;$('fields').innerHTML=m.fields.map(x=>'<label for="'+x.id+'">'+x.label+(x.options?'<select id="'+x.id+'">'+x.options.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select>':'<input required type="number" id="'+x.id+'" min="'+x.min+'" max="'+x.max+'" step="'+x.step+'">')+'</label>').join('');m.fields.forEach(x=>$(x.id).value=cache[i][x.id]??x.value);if(i===0 && cache[i].takeoff===undefined) applyClearanceSuggestion();run();}
function run(){const m=modes[active],v={};m.fields.forEach(x=>v[x.id]=x.options?$(x.id).value:Number($(x.id).value));cache[active]=v;rows=[];$('csv').hidden=true;if(!$('fields').checkValidity()){$('result').textContent='請輸入有效範圍內的數值。';return;}try{$('result').innerHTML=m.run(v);$('csv').hidden=active!==3;}catch(e){$('result').textContent=e.message;}}
$('tabs').addEventListener('click',e=>{if(e.target.dataset.i!==undefined)show(Number(e.target.dataset.i));});$('fields').addEventListener('input', event => {
  if (active === 0 && ['height', 'gender'].includes(event.target.id)) applyClearanceSuggestion();
  run();
});$('fields').addEventListener('submit',e=>e.preventDefault());
$('csv').onclick=()=>{const content='\uFEFF'+[['區段','累積距離(m)','步數','區段秒數','累積秒數','首欄後累積'],...rows].map(r=>r.join(',')).join('\n'),url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='400mH-touchdown.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('contrast').onclick=()=>document.body.classList.toggle('high');let size=16;function resize(d){size=Math.max(14,Math.min(24,size+d));document.documentElement.style.fontSize=size+'px';}$('minus').onclick=()=>resize(-1);$('plus').onclick=()=>resize(1);show(0);
