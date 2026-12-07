import {render, fireEvent} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
vi.mock('@decky/ui',()=>({Router:{}}));
import {GameActivity} from '../src/GameActivity';
import type {Controls} from '../src/Panel';

it('resumes from the external prompt or secondary action and ignores held input and open options', () => {
 const controls:Controls = {Button:props=><button {...props}/>, Group:({children})=><div>{children}</div>,Input:()=>null};
 const resume=vi.fn();
 const view=render(<GameActivity controls={controls} title="Test game" resume={resume} toDock={()=>{}} onModal={()=>{}}/>);
 const card=view.getByRole('button',{name:/Test game/});
 const prompt=view.getByText('Resume');
 expect(card.contains(prompt)).toBe(true);
 expect(prompt.closest('.ga-game-art')).toBeNull();
 fireEvent.click(prompt);
 const secondary=(repeat=false)=>fireEvent(card,new CustomEvent('vgp_onsecondaryaction',{bubbles:true,detail:{is_repeat:repeat}}));
 secondary();secondary(true);
 expect(resume).toHaveBeenCalledTimes(2);
 fireEvent.contextMenu(card);
 secondary();
 expect(resume).toHaveBeenCalledTimes(2);
});
