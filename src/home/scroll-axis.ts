import {consoleMotion} from './console-motion';
import {motionAllowed} from '../focus-motion';
import {createScrollAxis} from './scroll-engine';
export function scrollAxis(axis:'x'|'y'){
 return createScrollAxis(axis,consoleMotion.scrollRate[axis],motionAllowed);
}

export function alignedDestination(start:number,end:number,low:number,high:number,offset:number,destination:number){
    // Project the tile into the final viewport while a previous move is settling.
    const a=start+offset-destination,b=end+offset-destination;
    if(a<low)return start+offset-low;
    if(b>high)return end+offset-high;
    return destination;
}
