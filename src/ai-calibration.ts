import {adaptiveAI,positionFirstAI} from './ai-distance';
import {sourceRangeModel} from './source-range';
import {DIFFICULTIES,type Difficulty} from './catalog';
export interface AICalibration {
 stableShots:number;disturbed:boolean;
 terrainPending?:{x:number;y:number;slope:number;owner:number;event:number};
}
export const AI_STABLE_SHOTS=3;
export const AI_EFFECTIVE_CEILINGS=[.42,.55,.66,.77] as const;
/** Accuracy is an aim lapse/error model, never a hit roll or a damage override. */
export function calibrationProfile(difficulty:Difficulty,state:AICalibration,version='development',distance?:number){
 const level=DIFFICULTIES.findIndex(d=>d.id===difficulty),d=DIFFICULTIES[level];
 const warmup=(AI_STABLE_SHOTS-Math.min(AI_STABLE_SHOTS,state.stableShots))/AI_STABLE_SHOTS;
 const stableMiss=[.65,.50,.39,.30][level],penalty=level===3?(state.disturbed?.08:.04):(state.disturbed?.16:.12);
 const baseError=(difficulty==='normal'&&sourceRangeModel(version)?70:d.error)*(1+warmup*(state.disturbed?.7:.4));
 if(level>0&&positionFirstAI(version)){
  const range=distance!==undefined&&Number.isFinite(distance)?distance:.65;
  const near=Math.max(0,Math.min(1,(.65-range)/.15)),close=Math.max(0,1-range/.5),far=Math.max(0,Math.min(1,(range-.65)/.55));
  // Equal steps at the reference distance; near targets get a separate bonus.
  const step=level/3,ceiling=.31+step*.54;
  const simulationMargin=.065*step**5; // Allow for terrain and final safety corrections.
  const stable=ceiling+simulationMargin+near*(.13-step*.045)+close*.02-far*.11;
  const openingPenalty=state.stableShots===0?.075*step:0;
  const settledBonus=state.stableShots>0?.02*near*step+(level===3?.035*(1-near):0):0;
  const localCap=.96+.012*close+.02*(1-warmup);
  const missChance=1-Math.min(localCap,stable+settledBonus-openingPenalty-warmup*(.12-step*.068+(state.disturbed?.09:0)));
  const error=baseError*(1-step*.46)*(1-.65*near)*(1+.65*far);
  return {missChance,error,ceiling,warmup,distance,near,far};
 }
 if(adaptiveAI(version)&&distance!==undefined&&Number.isFinite(distance)){
  const near=Math.max(0,Math.min(1,(.6-distance)/.4)),far=Math.max(0,Math.min(1,(distance-.6)/.65));
  return {missChance:Math.min(.9,stableMiss+(1-AI_EFFECTIVE_CEILINGS[level]-stableMiss)*near+.18*far+warmup*penalty),error:baseError*(1-.65*near)*(1+.7*far),ceiling:AI_EFFECTIVE_CEILINGS[level],warmup,distance,near,far};
 }
 return {missChance:Math.min(.9,stableMiss+warmup*penalty),error:baseError,ceiling:AI_EFFECTIVE_CEILINGS[level],warmup};
}
export function calibrationDisturbed(state:AICalibration,x:number,y:number,slope:number){
 const old=state.terrainPending;if(!old)return false;
 return Math.abs(slope-old.slope)>=3*Math.PI/180||Math.abs(y-old.y)>=12||Math.abs(x-old.x)>=16;
}
export function advanceCalibration(state:AICalibration,version='development'){state.stableShots=Math.min(AI_STABLE_SHOTS,state.stableShots+1);state.disturbed=false;delete state.terrainPending;}
