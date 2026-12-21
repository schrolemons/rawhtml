'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const filters = {};
const filter = { register(name, fn) { filters[name] = fn; } };
const plugin = fs.readFileSync(require.resolve('../scripts/rawhtml-tag.js'), 'utf8');
vm.runInNewContext(plugin, { hexo: { extend: { filter } }, Buffer });

function render(content) {
  const data = filters.before_post_render({ content });
  return filters.after_post_render(data).content;
}

const plain = '{% rawhtml %}<p>第一段</p>{% endrawhtml %}';
const titled = '{% rawhtml title="第二段" height="calc(100vh - 160px)" %}正文{% endrawhtml %}';

test('an argument-free block uses the default title and preserves its body', () => {
  const html = render(plain);
  assert.match(html, /内嵌页面/);
  assert.match(html, /srcdoc="&lt;p&gt;第一段&lt;\/p&gt;"/);
});

test('adjacent blocks do not consume one another', () => {
  const html = render(plain + titled + plain);
  assert.equal(html.match(/<iframe /g).length, 3);
  assert.equal(html.match(/第一段/g).length, 2);
  assert.match(html, /第一段.*第二段.*第一段/);
  assert.ok(html.includes('height:calc(100vh - 160px)'));
});

test('inline and fenced examples stay intact before a real block', () => {
  const examples = ['`{% rawhtml %}`', '``' + plain + '``', '```html\n' + plain + '\n```', '~~~\n' + plain + '\n~~~'].join('\n');
  assert.equal(render(examples), examples);
  assert.ok(render(examples + '\n' + titled).startsWith(examples + '\n<div'));
});

test('HTML preserves JavaScript template strings and percentages', () => {
  const html = render('{%rawhtml width="95%"%}<script>let x = `ok`;</script>{%endrawhtml%}');
  assert.ok(html.includes('width:95%'));
  assert.ok(html.includes('let x = `ok`;'));
});

test('URL mode and parameter defaults still work', () => {
  const html = render("{% rawhtml src='/demo/' %}{% endrawhtml %}");
  assert.match(html, /src="\/demo\/"/);
  assert.doesNotMatch(html, /srcdoc=/);
});

test('unclosed and unrelated tags stay unchanged', () => {
  for (const text of ['{% rawhtml %}text', '{% rawhtmlx %}x{% endrawhtml %}', 'no tags']) {
    assert.equal(render(text), text);
  }
});
