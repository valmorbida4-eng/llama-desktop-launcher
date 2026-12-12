'use strict';

export type Step = { id: 'engine' | 'folder' | 'model' | 'start' | 'assistant'; done: boolean };

const isRunnable = (m: any) => {
  const name = String(m?.name || m?.path || '').toLowerCase();
  const file = String(m?.path || '').toLowerCase();
  return m?.engine === 'llamacpp' && !name.includes('mmproj') && !file.includes('mmproj') && !name.endsWith('.part') && !file.endsWith('.part');
};

export function onboardingSteps(state: any): Step[] {
  const dirs: any[] = Array.isArray(state?.config?.modelDirs) ? state.config.modelDirs : [];
  const models: any[] = Array.isArray(state?.models) ? state.models : [];
  return [
    { id: 'engine', done: !!state?.engineReady },
    { id: 'folder', done: dirs.some((d) => typeof d === 'string' && d.trim() !== '') },
    { id: 'model', done: models.some(isRunnable) },
    { id: 'start', done: !!state?.active },
    { id: 'assistant', done: state?.assistant?.modelInstalled === true },
  ];
}
