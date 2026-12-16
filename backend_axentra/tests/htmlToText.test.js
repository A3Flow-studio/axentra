import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MAX_TEXT_LENGTH, htmlToPlainText } from '../src/services/htmlToText.service.js';

test('B06 (Page 1 - Lists & Headings): converts headings, bullet/numbered/task lists, entities, and inline markup cleanly', () => {
  const samplePageWithLists = `
    <h1>Panduan Akses &amp; Reset Password</h1>
    <p>Ikuti langkah berikut sebelum menghubungi <strong>Helpdesk</strong>.</p>
    <h2>Langkah Utama</h2>
    <ul>
      <li>Buka portal&nbsp;klien resmi.</li>
      <li>Klik menu <em>Lupa Password</em>.</li>
    </ul>
    <ac:task-list>
      <ac:task>
        <ac:task-status>complete</ac:task-status>
        <ac:task-body>Aktifkan 2FA &lt;wajib&gt;</ac:task-body>
      </ac:task>
      <ac:task>
        <ac:task-status>incomplete</ac:task-status>
        <ac:task-body>Simpan kode cadangan</ac:task-body>
      </ac:task>
    </ac:task-list>
  `;

  const output = htmlToPlainText(samplePageWithLists);

  assert.equal(output.includes('<h1>'), false);
  assert.equal(output.includes('<ul>'), false);
  assert.equal(output.includes('<ac:'), false);
  assert.equal(output.includes('&amp;'), false);
  assert.equal(output.includes('&nbsp;'), false);
  assert.match(output, /Panduan Akses & Reset Password/);
  assert.match(output, /Ikuti langkah berikut sebelum menghubungi Helpdesk\./);
  assert.match(output, /- Buka portal klien resmi\./);
  assert.match(output, /- Klik menu Lupa Password\./);
  assert.match(output, /- \[x\] Aktifkan 2FA/);
  assert.match(output, /- \[ \] Simpan kode cadangan/);
  assert.ok(output.includes('<wajib>'));
});

test('B06 (Page 2 - Tables & Macros): formats tables into rows, keeps macro bodies (layout macros wrap real content) and drops macro parameters', () => {
  const samplePageWithTable = `
    <h1>Jadwal Layanan Support</h1>
    <ac:structured-macro ac:name="info">
      <ac:parameter ac:name="title">Jam Operasional</ac:parameter>
      <ac:rich-text-body><p>Respon prioritas untuk klien aktif.</p></ac:rich-text-body>
    </ac:structured-macro>
    <ac:structured-macro ac:name="unknown-widget">
      <ac:parameter ac:name="internalUuid">secret-999-widget</ac:parameter>
      <ac:rich-text-body><p>INTERNAL WIDGET PAYLOAD DO NOT INDEX</p></ac:rich-text-body>
    </ac:structured-macro>
    <table>
      <thead>
        <tr><th>Paket</th><th>Waktu Respon</th><th>Kanal</th></tr>
      </thead>
      <tbody>
        <tr><td><p>Alfa</p></td><td>1 jam</td><td>Portal &amp; JSM</td></tr>
        <tr><td>Beta</td><td>4 jam</td><td>Email</td></tr>
      </tbody>
    </table>
    <ac:structured-macro ac:name="code">
      <ac:parameter ac:name="language">bash</ac:parameter>
      <ac:plain-text-body><![CDATA[curl -I https://portal.example.com]]></ac:plain-text-body>
    </ac:structured-macro>
  `;

  const output = htmlToPlainText(samplePageWithTable);

  assert.equal(output.includes('<table'), false);
  assert.equal(output.includes('secret-999-widget'), false);
  // Body text of an unknown macro is page content and is kept; only its parameters are internal.
  assert.equal(output.includes('INTERNAL WIDGET PAYLOAD'), true);
  assert.match(output, /Respon prioritas untuk klien aktif\./);
  assert.match(output, /Paket \| Waktu Respon \| Kanal/);
  assert.match(output, /Alfa \| 1 jam \| Portal & JSM/);
  assert.match(output, /Beta \| 4 jam \| Email/);
  assert.match(output, /curl -I https:\/\/portal\.example\.com/);
});

test('B06 (Page 3 - Images & Truncation): handles Confluence/HTML images cleanly and truncates overly long text', () => {
  const samplePageWithImages = `
    <h1>Topologi VPN Klien</h1>
    <p>Lihat arsitektur berikut:</p>
    <ac:image ac:alt="Diagram VPN Kantor">
      <ri:attachment ri:filename="vpn-diagram-final.png" />
    </ac:image>
    <ac:image>
      <ri:attachment ri:filename="decorative-divider.png" />
    </ac:image>
    <img src="https://cdn.example.com/login.png" alt="Layar Login Portal" />
    <img src="https://cdn.example.com/pixel.gif" />
    <ac:link><ri:page ri:content-title="Panduan Lanjutan" /></ac:link>
  `;

  const imageOutput = htmlToPlainText(samplePageWithImages);
  assert.equal(imageOutput.includes('<'), false);
  assert.equal(imageOutput.includes('decorative-divider.png'), false);
  assert.equal(imageOutput.includes('pixel.gif'), false);
  assert.match(imageOutput, /\[Image: Diagram VPN Kantor\]/);
  assert.match(imageOutput, /\[Image: Layar Login Portal\]/);
  assert.match(imageOutput, /Panduan Lanjutan/);

  // Long text truncation at default and custom limits
  const longHtml = `<p>${'panduan '.repeat(4000)}</p>`;
  const truncatedDefault = htmlToPlainText(longHtml);
  assert.ok(truncatedDefault.length <= DEFAULT_MAX_TEXT_LENGTH);
  assert.ok(truncatedDefault.endsWith('...'));

  const truncatedCustom = htmlToPlainText(
    '<p>Kalimat pertama tentang panduan klien yang sangat panjang sekali untuk diuji pemotongannya.</p>',
    { maxLength: 45 }
  );
  assert.ok(truncatedCustom.length <= 45);
  assert.ok(truncatedCustom.endsWith('...'));
});

test('BKS-01/02: layout macros keep content, generated macros are dropped, lists keep numbers/nesting, code keeps indentation, links keep URLs', () => {
  const html = `
    <ac:structured-macro ac:name="section"><ac:rich-text-body>
      <ac:structured-macro ac:name="column"><ac:rich-text-body><p>Main content</p></ac:rich-text-body></ac:structured-macro>
    </ac:rich-text-body></ac:structured-macro>
    <ac:structured-macro ac:name="toc"><ac:parameter ac:name="maxLevel">3</ac:parameter></ac:structured-macro>
    <ol><li><p>Open settings</p></li><li>Click <a href="https://example.com/save">Save</a><ul><li>child a</li><li>child b</li></ul></li><li>Done</li></ol>
    <ac:structured-macro ac:name="code"><ac:plain-text-body><![CDATA[server:
  port: 80
    deep: 1]]></ac:plain-text-body></ac:structured-macro>`;
  const out = htmlToPlainText(html);
  assert.match(out, /Main content/);
  assert.equal(out.includes('maxLevel'), false);
  assert.match(out, /^1\. Open settings$/m);
  assert.match(out, /^2\. Click Save \(https:\/\/example\.com\/save\)$/m);
  assert.match(out, /^ {2}- child a$/m);
  assert.match(out, /^3\. Done$/m);
  assert.match(out, /^server:\n {2}port: 80\n {4}deep: 1$/m);
});
