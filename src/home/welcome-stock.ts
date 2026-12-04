export const stockNames=['Frostpine','Hearth','Sakura','Tidal','Emberwood','Polar','Dunes','Circuit','Orbital','Glacier'] as const;
export type StockName=typeof stockNames[number];
export const isStock=(value:unknown):value is StockName=>stockNames.some(name=>name===value);
export const stockMoves=(name:StockName)=>['Frostpine','Hearth','Tidal','Polar','Orbital'].includes(name);
export const stockURL=(name:StockName)=>`http://127.0.0.1:1337/plugins/Game Base Social/assets/welcome/${name}.webp`;
