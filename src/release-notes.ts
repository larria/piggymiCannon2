export const RELEASE_NOTES=[
 '设置新增「显示效果」：统一管理大厅、相册和对局，可选高档、中档、低档或静态，也可一键自动检测并设置。',
 '原「省电」对应低档，原「静态」继续生效；跟随系统减少动态效果时暂用静态。未手动选档时，持续卡顿会自动降档。',
 '选择只影响画面，保留原声、头像、地图视野、回合计时和回放数据；大厅闲时和对局按档位减少重绘与特效。',
];
export function readRelease(value:any):{version:string;notes:string[]}|null{
 if(typeof value?.version!=='string'||!/^v?\d+\.\d+\.\d+$/.test(value.version))return null;
 return {version:value.version.replace(/^v/,''),notes:Array.isArray(value.notes)?value.notes.filter((v:any)=>typeof v==='string'&&v.length>0&&v.length<=240).slice(0,12):[]};
}
export const UPDATE_RECEIPT='piggy-update-receipt';
export function consumeUpdateReceipt(storage:Pick<Storage,'getItem'|'removeItem'>,version:string){try{const target=storage.getItem(UPDATE_RECEIPT);storage.removeItem(UPDATE_RECEIPT);return target===version;}catch{return false;}}
