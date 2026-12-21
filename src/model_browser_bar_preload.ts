'use strict';
// Preload da barra da janela do navegador do modelo: só o botão Parar e o aviso de estado.
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('navegadorModelo',{
  parar:()=>ipcRenderer.send('navegador-modelo-parar'),
  aoMudar:(fn: (estado: any)=>void)=>{ipcRenderer.on('navegador-modelo-estado',(_e: any,estado: any)=>fn(estado));}
});
