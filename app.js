'use strict';
const $=id=>document.getElementById(id), opt=(a)=>a.map(x=>Array.isArray(x)?x:[x,x]);
const select=(id,label,options,value)=>({id,label,options:opt(options),value});
const num=(id,label,value,min,max,step=.01)=>({id,label,value,min,max,step});
const rules={women:{gap:8.5,first:13,last:10.5},men:{gap:9.14,first:13.72,last:14.02},long:{gap:35,first:45,last:40}};
const f=(v,n=2)=>Number(v).toFixed(n);
const metric=(label,value)=>'<div class="metric">'+label+'<strong>'+value+'</strong></div>';
const metrics=(...items)=>'<div class="metrics">'+items.map(x=>metric(...x)).join('')+'</div>';
const note=s=>'<p class="note">'+s+'</p>';
const shortHurdleModes = [3, 5].flatMap(steps => [
  { value: steps + '-standard', label: steps + ' 步｜標準基準', steps, reduction: 0 },
  ...[1, 2, 3].flatMap(level => [
    {
      value: steps + '-foot-' + level,
      label: steps + ' 步｜縮短 ' + level + ' 英呎（' + f(level * 30.48, 1) + ' cm）',
      steps,
      reduction: level * 0.3048
    },
    {
      value: steps + '-paper-' + level,
      label: steps + ' 步｜文獻縮短 ' + level + ' 級（' + level * 32 + ' cm）',
      steps,
      reduction: level * 0.32
    }
  ])
]);
const modes=[
{
  tab: '01 短欄間距',
  title: '100 / 110m 短欄步點規劃',
  desc: '選擇步數與欄距模式。選單中的縮短量以 3 步標準欄距為基準。5 步模式會維持同一平均步長並換算欄距。',
  fields: [
    select('gender', '組別', [['women', '女子 100mH'], ['men', '男子 110mH']], 'women'),
    num('height', '身高（cm，記錄用）', 165, 120, 220, 1),
    select('shortHurdleMode', '欄間步數與欄距模式',
      shortHurdleModes.map(({ value, label }) => [value, label]), '3-standard'),
    num('takeoff', '起跳距離（m）', 2, 0.5, 3.5),
    num('landing', '落地距離（m）', 1, 0.2, 2.5)
  ],
  run(v) {
    const { steps, reduction } = shortHurdleModes.find(({ value }) => value === v.shortHurdleMode);
    const threeStepSpacing = rules[v.gender].gap - reduction;
    const clearance = v.takeoff + v.landing;
    const averageStep = (threeStepSpacing - clearance) / 3;
    if (averageStep <= 0) throw Error('起跳與落地距離總和須小於 3 步基準欄距。');

    const spacing = clearance + averageStep * steps;
    const markers = Array.from({ length: steps }, (_, i) => {
      const step = i + 1;
      const label = step === steps ? '第 ' + step + ' 步（起跳點）' : '第 ' + step + ' 步';
      return label + ' ' + f(v.landing + averageStep * step) + ' m';
    });

    return metrics(
      ['3 步基準欄距', f(threeStepSpacing) + ' m'],
      [steps + ' 步設定欄距', f(spacing) + ' m'],
      ['平均步長', f(averageStep) + ' m'],
      ['起跳位置', f(spacing - v.takeoff) + ' m']
    ) + '<p>自上一欄起算：落地點 ' + f(v.landing) + ' m ｜ ' + markers.join(' ｜ ') + '</p>'
      + note('5 步欄距 =（3 步基準欄距 − 起跳與落地距離總和）× 5 ÷ 3 ＋ 起跳與落地距離總和。步點為等步長估算，實際步點請依選手量測調整。')
      + '<p>訓練法來源：<a href="https://coachesinsider.com/track-x-country/high-hurdles-a-methodical-approach-for-developing-high-hurdles-article/">Karim Abdel Wahab，〈A Methodical Approach for Developing High Hurdles〉</a>（原刊第 12 頁 Chart 1 與 5 步指引）。Chart 1 的 5 步距離是特定選手示例。本工具依輸入的起跳與落地距離計算，不會按身高套用常模。</p>';
  }
},
{tab:'02 長欄調整',title:'400mH 訓練欄距調整',desc:'以速度比例及步數比例估算間距，假設步頻穩定。',fields:[num('speed','比賽速度（%）',100,50,110,1),num('target','目標步數',15,9,21,1),num('current','目前步數',15,9,21,1)],run(v){let d=35*v.speed/100*v.target/v.current;return metrics(['估算訓練欄距',f(d)+' m'],['相對標準欄距',f(d-35)+' m'])+note('公式：35 × 速度比例 × 目標步數 / 目前步數。此為簡化訓練假設，不是原站校正模型。');}},
{tab:'03 成績預估',title:'400m 平跑與跨欄成績情境',desc:'以個別選手歷次測驗得到的跨欄秒差設定預估區間。',fields:[select('gender','組別',[['men','男子'],['women','女子']],'men'),num('flat','400m 平跑（秒）',55,30,150),select('pattern','欄間策略',['14→15 步','全程15步','15→16 步','全程16步','16→17 步'],'全程15步'),num('low','最小跨欄秒差（示例）',3.5,0,40),num('high','最大跨欄秒差（示例）',4.5,0,40)],run(v){if(v.low>v.high)throw Error('最小秒差不可大於最大秒差。');return metrics(['情境完賽區間',f(v.flat+v.low)+'–'+f(v.flat+v.high)+' s'],['戰術記錄',v.pattern])+note('秒差由教練輸入，預設值僅作操作示例。性別與步數為記錄欄位，不自動套用未驗證常模。');}},
{tab:'04 Touchdown',title:'400mH Touchdown 分段配速',desc:'依45 / 35 × 9 / 40公尺標準距離，設定後段速度衰減比例，產生目標時間分配。',fields:[select('category','組別',['大學男子','大學女子','高中男子','高中女子','國中男子','國中女子'],'大學男子'),num('goal','目標完賽（秒）',55,35,150),num('fade','末段相對首段時間倍率增幅（%）',20,0,80,1),num('steps','目標欄間步數',15,9,21,1)],run(v){const ds=[45,...Array(9).fill(35),40],weights=ds.map((d,i)=>d*(1+v.fade/100*i/10)*(i===0?1.12:1)),sum=weights.reduce((a,b)=>a+b,0),times=weights.map(w=>v.goal*w/sum);let dist=0,t=0,half=0;rows=times.map((s,i)=>{if(dist<200)half+=s*Math.min(ds[i],200-dist)/ds[i];dist+=ds[i];t+=s;return [i===0?'起跑至 H1':i===10?'H10 至終點':'H'+i+' 至 H'+(i+1),dist,i===0||i===10?'—':v.steps,f(s,3),f(t),i===0?'—':f(t-times[0])];});const gap=times.slice(1,10);return metrics(['首欄',f(times[0])+' s'],['九段欄間',f(gap.reduce((a,b)=>a+b,0))+' s'],['最後40m',f(times[10])+' s'],['前後200m差',f(v.goal-2*half)+' s'],['欄間極差',f(Math.max(...gap)-Math.min(...gap),3)+' s'])+'<div class="scroll"><table><thead><tr>'+['區段','累積距離(m)','步數','區段秒數','累積秒數','首欄後累積'].map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+note('使用距離與線性衰減權重分配目標總時間，首段權重乘1.12。此為規劃情境，非實測 touchdown；起落地偏移及組別差異未建模。');}}
];
let active=0,rows=[],cache=modes.map(()=>({}));function show(i){active=i;const m=modes[i];$('tabs').innerHTML=modes.map((x,j)=>'<button type="button" class="'+(j===i?'active':'')+'" aria-pressed="'+(j===i)+'" data-i="'+j+'">'+x.tab+'</button>').join('');$('title').textContent=m.title;$('description').textContent=m.desc;$('fields').innerHTML=m.fields.map(x=>'<label for="'+x.id+'">'+x.label+(x.options?'<select id="'+x.id+'">'+x.options.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select>':'<input required type="number" id="'+x.id+'" min="'+x.min+'" max="'+x.max+'" step="'+x.step+'">')+'</label>').join('');m.fields.forEach(x=>$(x.id).value=cache[i][x.id]??x.value);run();}
function run(){const m=modes[active],v={};m.fields.forEach(x=>v[x.id]=x.options?$(x.id).value:Number($(x.id).value));cache[active]=v;rows=[];$('csv').hidden=true;if(!$('fields').checkValidity()){$('result').textContent='請輸入有效範圍內的數值。';return;}try{$('result').innerHTML=m.run(v);$('csv').hidden=active!==3;}catch(e){$('result').textContent=e.message;}}
$('tabs').addEventListener('click',e=>{if(e.target.dataset.i!==undefined)show(Number(e.target.dataset.i));});$('fields').addEventListener('input',run);$('fields').addEventListener('submit',e=>e.preventDefault());
$('csv').onclick=()=>{const content='\uFEFF'+[['區段','累積距離(m)','步數','區段秒數','累積秒數','首欄後累積'],...rows].map(r=>r.join(',')).join('\n'),url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='400mH-touchdown.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('contrast').onclick=()=>document.body.classList.toggle('high');let size=16;function resize(d){size=Math.max(14,Math.min(24,size+d));document.documentElement.style.fontSize=size+'px';}$('minus').onclick=()=>resize(-1);$('plus').onclick=()=>resize(1);show(0);
