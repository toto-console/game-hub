import {useEffect,useRef} from 'react';
import {focusControl} from './navigation';
import type {Controls} from './Panel';
import {backgroundColors,defaultBackground,palettes,type Background} from './background';

export function BackgroundSettings({controls:{Button,Slider},value,change,error}:{
  controls:Controls;value:Background;change:(v:Background)=>void;error:string
}){
  const grid=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=grid.current;if(!el)return;
    const move=(event:Event)=>{
      const keys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
      const dir=event.type==='keydown'?keys.indexOf((event as KeyboardEvent).key):(event as CustomEvent).detail?.button-9;
      if(!Number.isInteger(dir)||dir<0||dir>3)return;
      const buttons=Array.from(el.querySelectorAll<HTMLElement>('.gbs-swatch'));
      const index=buttons.findIndex(button=>button.contains(event.target as Node));
      if(index<0)return;
      const cols=getComputedStyle(el).gridTemplateColumns.split(' ').length;
      if((dir===2&&index%cols===0)||(dir===3&&index%cols===cols-1))return;
      const target=buttons[index+[-cols,cols,-1,1][dir]];
      if(!target)return;
      event.preventDefault();event.stopImmediatePropagation();focusControl(target);
    };
    el.addEventListener('vgp_ondirection',move,true);el.addEventListener('keydown',move,true);
    return()=>{el.removeEventListener('vgp_ondirection',move,true);el.removeEventListener('keydown',move,true)};
  },[]);
  const names=[...Object.keys(palettes),'Custom'] as Background['name'][];
  return <section className="gbs-appearance" aria-label="Appearance"><h2>Appearance</h2><h3>Background Color</h3>
    <div className="gbs-swatches" ref={grid} role="group" aria-label="Background colors">{names.map(name=>{
      const {base,glow}=backgroundColors({...value,name});
      return <Button key={name} className="gbs-button gbs-swatch" aria-pressed={name===value.name} onClick={()=>change({...value,name})}>
        <span aria-hidden="true" style={{background:'linear-gradient(125deg,'+glow+','+base+')'}}/>
        {name}{name===value.name&&<b aria-hidden="true">✓</b>}
      </Button>;
    })}</div>
    {value.name==='Custom'&&<div className="gbs-custom-color">
      <label>Custom color <input type="color" value={value.color} onChange={e=>change({...value,color:e.target.value})}/></label>
      {Slider&&(['Red','Green','Blue'] as const).map((label,i)=>{
        const start=1+2*i;
        return <Slider key={label} label={label} max={100} value={Math.round(parseInt(value.color.slice(start,start+2),16)*100/255)}
          onChange={n=>change({...value,color:value.color.slice(0,start)+Math.round(n*255/100).toString(16).padStart(2,'0')+value.color.slice(start+2)})}/>;
      })}
      {Slider&&<Slider label="Brightness" value={value.brightness} max={100} onChange={brightness=>change({...value,brightness})}/>}
    </div>}
    <Button className="gbs-button" onClick={()=>change(defaultBackground)}>Restore Default</Button>
    {error&&<p role="status">{error}</p>}
  </section>;
}
