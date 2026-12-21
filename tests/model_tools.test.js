'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const tools=require('../build/app/model_tools.js');
const page=require('../build/app/chat_page.js');

test('as definições das ferramentas ficam num módulo só, usado pela página e pelo MCP',()=>{
  const d=tools.toolDefs();
  assert.deepEqual(d.web.map(t=>t.function.name),['web_search','open_page']);
  assert.deepEqual(d.browser.map(t=>t.function.name),['browser_open','browser_read','browser_click','browser_type','browser_scroll','browser_back']);
  assert.deepEqual(d.folders.map(t=>t.function.name),['folder_list','file_read','file_search','folder_create','file_write']);
  const m=tools.mcpTool(tools.FOLDER_TOOLS[4]);
  assert.equal(m.name,'file_write');assert.equal(m.description,tools.FOLDER_TOOLS[4].function.description);
  assert.equal(m.inputSchema.type,'object');assert.ok(m.inputSchema.properties.path&&m.inputSchema.properties.content);
  assert.deepEqual(m.inputSchema.required,['path','content']);
  const html=page.chatPage('n',{});
  assert.ok(html.includes('"toolDefs"'));
  assert.ok(!html.includes('const FOLDER_TOOLS=['),'a página não repete as definições');
  const script=html.match(/<script nonce="n">([\s\S]*)<\/script>/)[1];
  assert.doesNotThrow(()=>new Function(script));
});
