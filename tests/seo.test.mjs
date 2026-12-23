import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {checkRobots, sitemapPages} from '../scripts/check-live-seo.mjs';
const root=resolve('dist'), origin='https://epsomlocksmiths.co.uk';
const files=['index.html',...readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()&&existsSync(resolve(root,d.name,'index.html'))).map(d=>d.name+'/index.html')];
const pages=files.map(file=>({file,text:readFileSync(resolve(root,file),'utf8'),url:origin+(file==='index.html'?'/':'/'+file.replace('index.html',''))}));
const areaNames = ['Epsom', 'Ewell West', 'Stoneleigh', 'Worcester Park'];
const areaFiles = new Set(areaNames.map(name => 'locksmith-' + name.toLowerCase().replaceAll(' ', '-') + '/index.html'));
const utilityPages = ['404.html', 'staff.html', 'track.html'].map(file => ({
  file,
  text: readFileSync(resolve(root, file), 'utf8'),
  url: origin + '/' + file,
}));
const allPages = [...pages, ...utilityPages];
const textOf=(html,tag)=>[...html.matchAll(new RegExp(`<${tag}(?: [^>]*)?>([\\s\\S]*?)</${tag}>`,'g'))].map(m=>m[1].replace(/<[^>]*>/g,''));
test('all pages have unique metadata, one h1 and the intended indexability',()=>{
 assert.equal(pages.length,19);
 const titles=[],descriptions=[];
 for(const p of allPages){
  titles.push(textOf(p.text,'title')[0]);
  descriptions.push(p.text.match(/name="description" content="([^"]+)"/)[1]);
  assert.equal(p.text.match(/rel="canonical" href="([^"]+)"/)[1],p.url);
  const noindex = /<meta[^>]*name="robots"[^>]*content="[^"]*\bnoindex\b/.test(p.text);
  assert.equal(noindex, utilityPages.includes(p), p.file);
  if (!noindex) {
    assert.equal(textOf(p.text,'h1').length,1,p.file);
    assert.equal(p.text.match(/property="og:url" content="([^"]+)"/)[1],p.url);
  }
  assert.ok(!/bitcoin/i.test(p.text));
 }
 assert.ok(titles.every(Boolean));
 assert.equal(new Set(titles).size,allPages.length);assert.equal(new Set(descriptions).size,allPages.length);
});
test('sitemap contains exactly the public pages, excluding staff and tracking',()=>{
 const urls=sitemapPages(readFileSync(resolve(root,'sitemap.xml'),'utf8'));
 assert.deepEqual(urls.sort(),pages.map(p=>p.url).sort());
});
test('robots allows search crawlers on every sitemap page and detects a bot-specific block',()=>{
 const robots=readFileSync(resolve(root,'robots.txt'),'utf8');
 const urls=pages.map(page=>page.url);
 checkRobots(robots,urls);
 assert.throws(
  ()=>checkRobots(robots+'\nUser-agent: OAI-SearchBot\nDisallow: /locksmith-*/\n',urls),
  /OAI-SearchBot is blocked from/
 );
});
test('internal links, assets and fragments resolve without insecure URLs', () => {
  for (const page of allPages) {
    for (const [, attribute, ref] of page.text.matchAll(/\s(href|src|action)="([^"]*)"/g)) {
      const target = new URL(ref, page.url);
      const label = page.file + ' ' + attribute + '="' + ref + '"';
      assert.notEqual(target.protocol, 'http:', label);
      if (target.origin !== origin) continue;
      if (attribute === 'src') assert.ok(ref && target.pathname !== '/', label);
      if (target.pathname === '/api/contact') {
        assert.equal(attribute, 'action', label);
        assert.ok(existsSync('api/contact.mjs'), label);
        continue;
      }
      const file = target.pathname.slice(1).replace(/\/$/, '/index.html') || 'index.html';
      assert.ok(existsSync(resolve(root, file)), label);
      if (target.hash) {
        const linkedPage = allPages.find(candidate => candidate.file === file);
        assert.ok(linkedPage?.text.includes('id="' + target.hash.slice(1) + '"'), label);
      }
    }
  }
  for (const file of readdirSync(root).filter(name => name.endsWith('.css'))) {
    const stylesheet = readFileSync(resolve(root, file), 'utf8');
    for (const [, ref] of stylesheet.matchAll(/url\(\s*["']?([^"'\s)]+)["']?\s*\)/g)) {
      const target = new URL(ref, origin + '/' + file);
      assert.notEqual(target.protocol, 'http:', file + ': ' + ref);
      if (target.origin === origin) assert.ok(existsSync(resolve(root, target.pathname.slice(1))), file + ': ' + ref);
    }
  }
});
test('structured data is valid, breadcrumbs match pages, FAQ answers match visible text',()=>{
 for(const p of pages){
  const graph=JSON.parse(p.text.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const web=graph.find(n=>['WebPage','FAQPage','CollectionPage'].includes(n['@type']));assert.equal(web.url,p.url);
  if(p.file!=='index.html'){
   const crumbs=graph.find(n=>n['@type']==='BreadcrumbList').itemListElement;
   assert.equal(crumbs.at(-1).item,p.url);assert.match(p.text,/aria-label="Breadcrumb"/);
  }
  if(web['@type']==='FAQPage'){
   const visible = p.text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
   for(const q of web.mainEntity){assert.ok(visible.includes(q.name));assert.ok(visible.includes(q.acceptedAnswer.text));}
  }
 }
});
test('area pages keep local questions and service links without duplicating guide prices', () => {
  const areas = pages.filter(page => areaFiles.has(page.file));
  assert.equal(areas.length, 4);
  const heroDescriptions = new Set();
  for (const { file, text } of areas) {
    assert.doesNotMatch(text, /£/, file);
    const hero = text.match(/<section class="area-hero"[\s\S]*?<\/section>/)?.[0];
    assert.ok(hero, file);
    heroDescriptions.add(textOf(hero, 'p')[0]);
    const services = text.match(/<section class="section" aria-labelledby="area-services-title"[\s\S]*?<\/section>/)?.[0];
    assert.ok(services, file);
    const links = [...services.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(links).size, 3, file);
    assert.ok(links.includes('/emergency-door-opening/') || links.includes('/lock-repairs-replacement/'), file);
    assert.match(text, /<section class="section area-questions"/, file);
  }
  assert.equal(heroDescriptions.size, areas.length);
  for (const page of pages.filter(page => page.text.includes('£'))) {
    assert.ok(page.text.includes('confirms the price before work starts'), page.file);
  }
});

test('all public pages describe the same locksmith business and use its confirmed phone number',()=>{
 for(const p of pages){
  assert.ok(p.text.includes('0203 7720564'),p.file);
  for(const [,number] of p.text.matchAll(/href="tel:([^"]+)"/g))assert.equal(number,'02037720564',p.file);
  const graph=JSON.parse(p.text.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const business=graph.find(n=>n['@id']===origin+'/#business');
  assert.equal(business['@type'],'Locksmith',p.file);
  assert.equal(business.url,origin+'/',p.file);
  assert.equal(business.telephone,'+442037720564',p.file);
  assert.equal(business.address, undefined, p.file);
  assert.deepEqual(business.areaServed.map(area => area.name).sort(), areaNames, p.file);
  const [hours] = business.openingHoursSpecification;
  assert.deepEqual(hours.dayOfWeek, ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], p.file);
  assert.equal(hours.opens, '00:00', p.file);
  assert.equal(hours.closes, '23:59', p.file);
  const [opening, replacement] = business.makesOffer;
  assert.equal(opening.price, 89, p.file);
  assert.equal(opening.priceCurrency, 'GBP', p.file);
  assert.equal(replacement.priceSpecification.minPrice, 65, p.file);
  assert.equal(replacement.priceSpecification.priceCurrency, 'GBP', p.file);
  assert.ok(!/02045058291|020 4505 8291|442045058291/.test(p.text),p.file);
 }
 assert.match(readFileSync(resolve(root,'app.js'),'utf8'),/phone: '0203 7720564'/);
 for(const file of ['dist/enquiry.js','api/contact.mjs'])assert.ok(!/02045058291|020 4505 8291|442045058291/.test(readFileSync(file,'utf8')),file);
});

test('header and footer directly link to every service and area on all public pages',()=>{
 const targets=pages.filter(p=>!['index.html','faq/index.html','our-work/index.html'].includes(p.file)).map(p=>'/'+p.file.replace('index.html',''));
 for(const p of pages){
  const desktop=p.text.match(/<nav class="desktop-nav"[\s\S]*?<\/nav>/)[0];
  const mobile=p.text.match(/<nav id="mobile-nav"[\s\S]*?<\/nav>/)[0];
  const footer=p.text.match(/<footer>[\s\S]*?<\/footer>/)[0];
  for(const target of targets)for(const nav of [desktop,mobile,footer])assert.ok(nav.includes(`href="${target}"`),`${p.file}: ${target}`);
 }
});
test('area titles use clear location names and 404 is excluded from indexing',()=>{
 for(const name of areaNames){
  const p=pages.find(p=>p.file==='locksmith-'+name.toLowerCase().replaceAll(' ','-')+'/index.html');
  assert.equal(textOf(p.text,'h1')[0],'Locksmith in '+name);
  assert.equal(textOf(p.text,'title')[0],'Locksmith in '+name+' | Epsom Local Locksmith');
 }
 assert.match(readFileSync(resolve(root,'404.html'),'utf8'),/name="robots" content="noindex"/);
});

test('the homepage has distinct service links and a native enquiry form', () => {
  const home = pages.find(page => page.file === 'index.html').text;
  const services = home.match(/<section id="services"[\s\S]*?<\/section>/)[0];
  const serviceLinks = [...services.matchAll(/<h[34]><a href="([^"]+)"/g)].map(match => match[1]);
  assert.equal(serviceLinks.length, 9);
  assert.equal(new Set(serviceLinks).size, serviceLinks.length);

  assert.match(home, /£89<\/strong>\s*<small>· No call-out charge/);

  const form = home.match(/<form id="enquiry-form"[\s\S]*?<\/form>/)[0];
  assert.match(form, /method="post"/i);
  assert.match(form, /action="\/api\/contact"/);
  assert.match(form, /enctype="multipart\/form-data"/);
  const submit = form.match(/<button\b[^>]*type="submit"[^>]*>/)[0];
  assert.doesNotMatch(submit, /\bdisabled\b/);
});

test('homepage quick links dial for urgent help and select valid enquiry services', () => {
  const home = pages.find(page => page.file === 'index.html').text;
  const links = home.match(/<nav class="service-quick-links"[\s\S]*?<\/nav>/)?.[0];
  assert.ok(links);
  assert.match(links, /href="tel:02037720564"/);
  const enquiries = [...links.matchAll(/href="#enquiry" data-service="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(enquiries, ['Lock replacement or repair', 'Car locks or replacement keys']);
  const select = home.match(/<select[^>]+id="enquiry-service"[\s\S]*?<\/select>/)[0];
  for (const service of enquiries) assert.ok(select.includes(`<option>${service}</option>`), service);
  assert.match(home, /<div class="mobile-call-bar" hidden>[\s\S]*?href="tel:02037720564"/);
});

test('the homepage and area pages feature a single work row with a before-and-after job', () => {
  const workPages = pages.filter(page => page.file === 'index.html' || areaFiles.has(page.file));
  for (const { file, text } of workPages) {
    const carousel = text.match(/<section id="recent-work"[\s\S]*?<\/section>/)?.[0];
    assert.ok(carousel, file);
    assert.equal([...carousel.matchAll(/class="work-carousel-track"/g)].length, 1, file);
    assert.equal([...carousel.matchAll(/class="work-carousel-card(?=[" ])/g)].length, 6, file);
    assert.match(carousel, /<div class="work-carousel-pair">[\s\S]*?<figcaption>Before<\/figcaption>[\s\S]*?<figcaption>After boarding<\/figcaption>/);
    assert.match(carousel, /href="\/our-work\/"[^>]*>View all work/);
    assert.match(carousel, /aria-label="Previous jobs" aria-controls="recent-work-track"/);
    assert.match(carousel, /aria-label="Next jobs" aria-controls="recent-work-track"/);
    assert.ok(text.indexOf(carousel) < text.indexOf(file === 'index.html' ? 'id="services"' : 'id="area-services-title"'), file);
    if (file !== 'index.html') assert.match(carousel, /Jobs from across our service area\./);
  }
});
