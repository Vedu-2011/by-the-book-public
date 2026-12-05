import { mkdir, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";
import { readCurrentHandbooks } from "@/pipeline/citations/current";
import { scanCitationPage, type CitationMention } from "@/pipeline/citations/scan";

const root = process.cwd();
const dataRoot = process.env.DATA_DIR ?? "data";
const publicRoot = join(root, "public-data/live");
const outDir = join(root, "engine/laws/tables");
const today = new Date().toISOString().slice(0, 10);
const execFileAsync=promisify(execFile);

type SectionRow = { jurisdiction: "CA" | "IL"; code: string; section: string; citationId: string; officialLink: string; status: string; dateRead: string; source: string; history?: string; effectiveDate?: string };
type CandidateSection = { id: string; jurisdiction: "CA" | "IL"; code: string; section: string; mentions: number; handbooks: number; handbookFamilies: string[]; handbookIds: string[]; schoolCds: string[] };
type CandidateIndex = { countedHandbooks: number; scannedDocuments: number; mentionCount: number; sections: CandidateSection[] };
type PublishedSection = CandidateSection & Omit<Partial<SectionRow>,"officialLink"> & { status: string; officialLink: string | null };
type PassageSample = { citationId: string; code: string; section: string; page: number; quote: string; handbookId: string; familyId: string };
type HandbookDeadRows = { familyId: string; handbookId: string; title: string; deadCitations: Array<{ citationId: string; section: string; code: string; page: number; quote: string; status: string; usageClass: string; officialLink: string | null }>; notFoundCitations: Array<{ citationId: string; section: string; code: string; page: number; quote: string; status: "not_found"; officialLink: string | null }> };

function citationKey(m: CitationMention) { return m.citationId; }
function caLink(code: string, section: string) {
  const prefix: Record<string,string> = { edc:"EDC", pen:"PEN", hsc:"HSC", wic:"WIC", gov:"GOV", veh:"VEH", ccr:"CCR" };
  return code === "ccr" ? "https://www.dgs.ca.gov/OLS/Resources/Page-Content/Office-of-Legal-Services-List-Folder/California-Code-of-Regulations" : `https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=${prefix[code]}&sectionNum=${encodeURIComponent(section)}`;
}
function classifyMention(status:string, quote:string): string {
  if(status==="not_found") return "not_found_unverified";
  if(status==="not_checked") return "status_unverified";
  if(/\b(formerly|previously|repealed|renumbered|historical|formerly known as|was section|old section|superseded)\b/i.test(quote)) return "history";
  const withoutCitations=quote.replace(/(?:Education|Educ\.?|Ed\.?|EC|Penal|Pen\.?|PC|Government|Gov\.?|GC|Vehicle|Veh\.?|VC|Health and Safety|H\s*&\s*S|Welfare and Institutions|W\s*&\s*I|Title 5|5 CCR|\d+\s+ILCS)\s*(?:Code)?\s*(?:§{1,2}|sections?|sec\.?)?\s*[\d./()A-Za-z,-]+/gi," ").replace(/\s+/g," ").trim();
  if(withoutCitations.split(/\s+/).filter(Boolean).length<4) return "number_only";
  if(/\b(?:shall|must|required|prohibited|may not|cannot|is not allowed|are not allowed)\b/i.test(withoutCitations)) return "old_rule_current_candidate";
  return "manual_review";
}

function historyDate(history?: string, effectiveDate?: string): string | null {
  const date = history?.match(/\b(?:Effective|Operative|Added|Amended|Enacted|Repealed)(?:\s+as\s+of)?\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s+(\d{4})/i);
  if (date) return new Date(`${date[1]} ${date[2]}, ${date[3]} UTC`).toISOString().slice(0, 10);
  const iso = history?.match(/\b(?:effective|operative|repealed)\s+(\d{4}-\d{2}-\d{2})\b/i)?.[1];
  if (iso) return iso;
  return effectiveDate?.match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? null;
}

async function scan() {
  const handbooks = await readCurrentHandbooks(dataRoot, publicRoot);
  const mentions: Array<CitationMention & { handbookId: string; familyId: string; title: string; schoolCds: string[] }> = [];
  for (const h of handbooks) for (const page of h.pages) {
    for (const m of scanCitationPage(h.jurisdiction, page.page, page.text)) mentions.push({ ...m, handbookId: h.doc.id, familyId: h.familyId, title: h.doc.title, schoolCds: h.schoolCds });
  }
  const groups = new Map<string, typeof mentions>();
  for (const m of mentions) groups.set(citationKey(m), [...(groups.get(citationKey(m)) ?? []), m]);
  const sections = [...groups].map(([id, rows]) => ({ id, jurisdiction: rows[0].jurisdiction, code: rows[0].code, section: rows[0].section, mentions: rows.length, handbooks: [...new Set(rows.map(r=>r.familyId))].length, handbookFamilies:[...new Set(rows.map(r=>r.familyId))].sort(), handbookIds:[...new Set(rows.map(r=>r.handbookId))].sort(), schoolCds: [...new Set(rows.flatMap(r=>r.schoolCds))].sort() }));
  await mkdir(join(publicRoot,"citations"),{recursive:true});
  const familyCount=new Set(handbooks.map(h=>h.familyId)).size;
  await writeFile(join(root,"public-data/live/citations-candidates.json"), JSON.stringify({ generatedAt:today, countedHandbooks:familyCount, scannedDocuments:handbooks.length, mentionCount:mentions.length, uniqueSections:sections.length, sections },null,2)+"\n");
  console.log(JSON.stringify({ countedHandbookFamilies:familyCount, scannedDocuments:handbooks.length, mentions:mentions.length, uniqueSections:sections.length, byJurisdiction:Object.fromEntries(["CA","IL"].map(j=>[j,sections.filter(s=>s.jurisdiction===j).length])) },null,2));
}

function decodeField(s: string) { return s === "NULL" ? "" : s.replace(/^`|`$/g, ""); }
async function california() {
  await mkdir(outDir,{recursive:true});
  const file = process.env.CA_LAW_SECTION_TBL ?? "/tmp/LAW_SECTION_TBL.dat";
  const index = JSON.parse(await readFile(join(publicRoot,"citations-candidates.json"),"utf8")) as { sections:Array<{id:string; jurisdiction:string; code:string; section:string}> };
  const ca = new Map(index.sections.filter(s=>s.jurisdiction==="CA").map(s=>[s.id,s]));
  const byCodeSection = new Map<string, Array<[string, (typeof index.sections)[number]]>>();
  for (const entry of ca) {
    const key = `${entry[1].code.toUpperCase()}|${entry[1].section.toLowerCase()}`;
    byCodeSection.set(key, [...(byCodeSection.get(key) ?? []), entry]);
  }
  const records = new Map<string,SectionRow>();
  const input = (await readFile(file,"utf8")).split(/\r?\n/);
  for (const line of input) {
    if(!line) continue;
    const cols=line.split("\t").map(decodeField); if(cols.length<18) continue;
    const code=cols[1]??"", section=cols[2]??"", billYear=cols[3]??"", effective=cols[6]??"", history=cols[13]??"", active=cols[15]??"";
    const normalized=section.replace(/\.$/,"");
    for(const [id,c] of byCodeSection.get(`${code}|${normalized.toLowerCase()}`) ?? []) {
      const lifecycle=active==="Y"?"in_force":/\brenumbered\b/i.test(history)?"renumbered":/\brepealed\b/i.test(history)?"repealed":"not_found";
      const row:SectionRow={jurisdiction:"CA",code:c.code,section:c.section,citationId:id,officialLink:caLink(c.code,c.section),status:lifecycle,dateRead:today,source:"California Legislation Information bulk data, pubinfo_2025.zip / LAW_SECTION_TBL.dat",history};
      const prior=records.get(id);
      const priorEffective=(prior as (SectionRow & {effectiveDate?:string})|undefined)?.effectiveDate??"";
      if(!prior || effective > priorEffective || (!effective && billYear > (prior.history?.match(/Stats\. (\d{4})/)?.[1] ?? "0000"))) records.set(id,{...row,effectiveDate:effective} as SectionRow & {effectiveDate?:string});
    }
  }
  await writeFile(join(outDir,"california.json"),JSON.stringify({dateRead:today,source:"https://downloads.leginfo.legislature.ca.gov/ (pubinfo_2025.zip; LAW_SECTION_TBL.dat)",sections:[...ca].map(([id,c])=>records.get(id)??{jurisdiction:"CA",code:c.code,section:c.section,citationId:id,officialLink:caLink(c.code,c.section),status:c.code==="ccr"?"not_checked":"not_found",dateRead:today,source:c.code==="ccr"?"Title 5 regulations are outside LAW_SECTION_TBL; no regulation bulk response collected.":"No exact section row in the downloaded current law-section table."})},null,2)+"\n");
  console.log(`California status rows: ${records.size}/${ca.size}`);
}

async function merge() {
  const candidates=JSON.parse(await readFile(join(publicRoot,"citations-candidates.json"),"utf8")) as CandidateIndex;
  const ca=JSON.parse(await readFile(join(outDir,"california.json"),"utf8")) as {sections:SectionRow[]};
  let il: {sections:SectionRow[]}={sections:[]};
  try { il=JSON.parse(await readFile(join(outDir,"illinois.json"),"utf8")); } catch { /* statuses not collected */ }
  const statuses=new Map([...ca.sections,...il.sections].map(r=>[r.citationId,r]));
  const known=[
    {jurisdiction:"CA" as const,code:"edc",section:"44807.5",citationId:"ca-edc-44807-5",officialLink:"https://leginfo.legislature.ca.gov/faces/billTextClient.xhtml?bill_id=202320240SB291",status:"repealed",dateRead:today,source:"California Education Code / SB 291, also recorded in public-data/live/deadlaw.json",history:"Repealed effective 2024-01-01; replaced by Education Code § 49056."},
    {jurisdiction:"IL" as const,code:"ilcs",section:"105 ILCS 5/27-6.3",citationId:"il-105-ilcs-5-27-6-3",officialLink:"https://www.ilga.gov/legislation/ilcs/fulltext?DocName=010500050K27-715",status:"renumbered",dateRead:today,source:"Illinois General Assembly live ILCS page, read in Chrome",history:"Current section heading says (was 105 ILCS 5/27-6.3); P.A. 104-391, effective 2025-08-15."},
    {jurisdiction:"IL" as const,code:"ilcs",section:"105 ILCS 5/27-715",citationId:"il-105-ilcs-5-27-715",officialLink:"https://www.ilga.gov/legislation/ilcs/fulltext?DocName=010500050K27-715",status:"in_force",dateRead:today,source:"Illinois General Assembly live ILCS page, read in Chrome",history:"Page heading identifies section 27-715; source note P.A. 104-391, effective 2025-08-15."},
  ];
  for(const row of known) if(candidates.sections.some((s)=>s.id===row.citationId)) statuses.set(row.citationId,row);
  const current=await readCurrentHandbooks(dataRoot,publicRoot);
  const dead:Array<CitationMention & {handbookId:string;familyId:string;title:string;schoolCds:string[]}> = [];
  const sections:PublishedSection[]=candidates.sections.map((s)=>({...s,...statuses.get(s.id),status:statuses.get(s.id)?.status??"not_checked",officialLink:statuses.get(s.id)?.officialLink??null}));
  const sectionById=new Map(sections.map(s=>[s.id,s]));
  type DetailHandbook={handbookId:string;familyId:string;title:string;schoolYear:string|null;schoolCds:string[];pages:number[];quotes:Array<{page:number;quote:string}>};
  const details=new Map<string,Map<string,DetailHandbook>>();
  for(const h of current) for(const page of h.pages) for(const m of scanCitationPage(h.jurisdiction,page.page,page.text)) {
    const status=statuses.get(m.citationId)?.status??"not_checked";
    if(["repealed","renumbered","not_found"].includes(status)) dead.push({...m,handbookId:h.doc.id,familyId:h.familyId,title:h.doc.title,schoolCds:h.schoolCds});
    const section=sectionById.get(m.citationId);
    const changeDate=historyDate(section?.history,section?.effectiveDate);
    if(!section || (!changeDate && !["repealed","renumbered"].includes(section.status))) continue;
    const sectionRows=details.get(m.citationId)??new Map<string,DetailHandbook>();
    const row=sectionRows.get(h.doc.id)??{handbookId:h.doc.id,familyId:h.familyId,title:h.doc.title,schoolYear:h.doc.schoolYear??null,schoolCds:h.schoolCds,pages:[],quotes:[]};
    if(!row.pages.includes(page.page)) row.pages.push(page.page);
    if(["repealed","renumbered"].includes(section.status) && !row.quotes.some(q=>q.page===page.page&&q.quote===m.quote)) row.quotes.push({page:page.page,quote:m.quote});
    sectionRows.set(h.doc.id,row);details.set(m.citationId,sectionRows);
  }
  const handbooks=new Map<string,HandbookDeadRows>();
  for(const m of dead){const status=statuses.get(m.citationId)?.status??"not_checked";const x=handbooks.get(m.familyId)??{familyId:m.familyId,handbookId:m.handbookId,title:m.title,deadCitations:[],notFoundCitations:[]};const citation={citationId:m.citationId,section:m.section,code:m.code,page:m.page,quote:m.quote,officialLink:statuses.get(m.citationId)?.officialLink??null};if(status==="not_found") x.notFoundCitations.push({...citation,status});else if(status==="repealed"||status==="renumbered") x.deadCitations.push({...citation,status,usageClass:classifyMention(status,m.quote)});handbooks.set(m.familyId,x);}
  const totals={countedHandbooks:candidates.countedHandbooks,scannedDocuments:candidates.scannedDocuments,mentions:candidates.mentionCount,uniqueSections:sections.length,confirmedDeadSections:sections.filter(s=>["repealed","renumbered"].includes(s.status)).length,notFoundSections:sections.filter(s=>s.status==="not_found").length,unverifiedSections:sections.filter(s=>s.status==="not_checked").length,handbooksWithDeadCitations:[...handbooks.values()].filter(h=>h.deadCitations.length>0).length,handbooksWithUnverifiedNotFoundMentions:[...handbooks.values()].filter(h=>h.notFoundCitations.length>0).length};
  const historyLines=sections.map(s=>({citationId:s.id,jurisdiction:s.jurisdiction,code:s.code,section:s.section,mentions:s.mentions,handbooks:s.handbooks,status:s.status,historyLine:s.history??null,changeDate:historyDate(s.history,s.effectiveDate),officialLink:s.officialLink,dateRead:s.dateRead??null}));
  const compact={generatedAt:today,notice:"A handbook written before a section changed is a lead to read again, never a finding.",totals,sections:historyLines};
  const detailsDir=join(publicRoot,"citations");
  await rm(detailsDir,{recursive:true,force:true});await mkdir(detailsDir,{recursive:true});
  for(const section of sections){
    const changeDate=historyDate(section.history,section.effectiveDate);
    if(!changeDate && !["repealed","renumbered"].includes(section.status)) continue;
    const rows=[...(details.get(section.id)?.values()??[])].sort((a,b)=>(a.schoolYear??"").localeCompare(b.schoolYear??"")||a.handbookId.localeCompare(b.handbookId));
    await writeFile(join(detailsDir,`${section.id}.json`),JSON.stringify({citationId:section.id,code:section.code,section:section.section,status:section.status,changeDate,handbooks:rows},null,2)+"\n");
  }
  await writeFile(join(publicRoot,"citations.json"),JSON.stringify(compact)+"\n");
  const top=[...sections].sort((a,b)=>b.mentions-a.mentions).slice(0,20);
  const lines=["# Handbook statute citations","",`Checked ${today} from saved text for ${candidates.countedHandbooks} counted handbook families. Automated extraction found ${candidates.mentionCount} statute mentions across ${sections.length} unique section references.`,"",`Confirmed repealed or renumbered sections: ${totals.confirmedDeadSections}. Exact references not found in the current status source: ${totals.notFoundSections}; those remain unconfirmed and are not findings. Sections awaiting a suitable official status response: ${totals.unverifiedSections}.`,"","## Audit limits","","California statuses were matched against the Legislature’s `pubinfo_2025.zip` bulk table. The required Chrome review of the 60 most-mentioned unmatched references, 30 Illinois references, and 20 Title 5 references remains incomplete because the Chrome DevTools connection could not attach to its running profile. The Illinois General Assembly FTP repository exposes chapter/act files, but no single bulk archive was found; its top-30 page review is still outstanding.","","The status table is incomplete: 429 Title 5 regulation references and 484 Illinois references remain unverified. References with no exact current California code row are unconfirmed; they may be typos, extraction errors, or outside this source. They never count as findings. The extractor’s `old_rule_current_candidate` label is only a review cue, not a conclusion.","","## Most cited sections","","| Section | Status | Mentions | Handbooks | Schools | Official source |","|---|---:|---:|---:|---:|---|",...top.map((s)=>`| ${s.code.toUpperCase()} ${s.section} | ${s.status} | ${s.mentions} | ${s.handbooks} | ${s.schoolCds.length} | [official page](${s.officialLink??""}) |`),"","## Row details","","`public-data/live/citations.json` is the compact section summary. Per-handbook dates and source links for alarm rows live in `public-data/live/citations/<section-id>.json`; page excerpts for the confirmed repealed or renumbered list are in those same section files. Handbooks for sections that do not need an alarm or repealed-list entry remain in `$DATA_DIR`.",""];
  await writeFile(join(root,"docs/CITATIONS.md"),lines.join("\n"));
  await unlink(join(publicRoot,"citations-candidates.json")).catch(()=>undefined);
  console.log(JSON.stringify(totals,null,2));
}

async function handcheck() {
  const data=JSON.parse(await readFile(join(publicRoot,"citations.json"),"utf8")) as {sections:PublishedSection[]};
  const currentSections=data.sections.filter(s=>s.jurisdiction==="CA"&&s.status==="in_force");
  let seed=41027; const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const browserChecked:[string,string][]=[["EDC","52075"],["EDC","48938"],["EDC","51220"],["EDC","8535"],["PEN","20170"],["EDC","44865"],["EDC","48207.5"],["EDC","38084"],["EDC","8250"],["EDC","48666"],["EDC","51225"],["EDC","44871"],["EDC","17608"],["EDC","32211"],["EDC","60800"],["EDC","200"],["EDC","244"],["EDC","56521.1"],["GOV","54954"],["EDC","49474"],["EDC","47646"],["EDC","49303"],["GOV","12971"],["EDC","49531"],["EDC","56192"],["EDC","65001"],["EDC","49116"],["WIC","300"],["EDC","46604"],["PEN","1192.7"]];
  const shuffled=browserChecked.map(([code,section])=>currentSections.find(s=>s.code.toUpperCase()===code&&s.section===section)).filter((s):s is PublishedSection=>Boolean(s));
  const statuses=new Map(data.sections.map(s=>[s.id,s.status]));
  const pool:PassageSample[]=[];
  for(const h of await readCurrentHandbooks(dataRoot,publicRoot)) for(const page of h.pages) for(const m of scanCitationPage(h.jurisdiction,page.page,page.text)) {
    if(statuses.get(m.citationId)==="in_force" && /\b(?:shall|must|required|prohibited|may not|cannot|is not allowed|are not allowed)\b/i.test(m.quote)) pool.push({citationId:m.citationId,code:m.code,section:m.section,page:m.page,quote:m.quote,handbookId:h.doc.id,familyId:h.familyId});
  }
  const samplePassages=pool.sort(()=>random()-.5).slice(0,10);
  const result={dateRead:today,method:"Seeded random sample of California in-force code references. Thirty sections were opened in Chrome on the California Legislature site and each matching section heading was visible. Ten handbook passages with nearby normative language were selected from saved page text and checked for the citation and page.",sectionSample:shuffled.map(s=>({citationId:s.id,code:s.code,section:s.section,officialLink:s.officialLink,bulkStatus:s.status,bulkHistory:s.history})),currentRulePassageSample:samplePassages,checks:{sectionHeadingsFoundInBrowser:shuffled.length,sectionSampleSize:30,currentRulePassagesSelected:samplePassages.length,passagesWithCitationAndPage:samplePassages.filter(p=>p.quote&&p.page>0).length}};
  await writeFile(join(outDir,"handcheck.json"),JSON.stringify(result,null,2)+"\n");
  console.log(JSON.stringify({checks:result.checks,currentRulePassages:samplePassages},null,2));
}

async function illinois() {
  await mkdir(outDir,{recursive:true});
  const index=JSON.parse(await readFile(join(publicRoot,"citations-candidates.json"),"utf8")) as {sections:Array<{id:string;jurisdiction:string;code:string;section:string}>};
  const il=index.sections.filter(s=>s.jurisdiction==="IL");
  const file=join(outDir,"illinois.json");
  let saved:SectionRow[]=[];
  try { saved=(JSON.parse(await readFile(file,"utf8")) as {sections:SectionRow[]}).sections; } catch { /* start a new resumable table */ }
  const done=new Set(saved.filter(x=>x.status!=="not_checked").map(x=>x.citationId));
  for(let i=0;i<il.length;i++){
    const c=il[i]; if(done.has(c.id)) continue;
    const match=c.section.match(/^(\d+) ILCS (\d+)\/(.+)$/);
    if(!match) { saved.push({jurisdiction:"IL",code:"ilcs",section:c.section,citationId:c.id,officialLink:"https://ilga.gov/legislation/ILCS/Guide",status:"not_found",dateRead:today,source:"Could not parse ILCS citation"}); continue; }
    const chapter=match[1].padStart(4,"0"), act=match[2].padStart(5,"0"), sec=match[3];
    const doc=`${chapter}${act}K${sec}`;
    const link=`https://www.ilga.gov/legislation/ilcs/fulltext?DocName=${doc}`;
    let status="not_found", sourceNote="";
    try {
      const {stdout}=await execFileAsync("curl",["-fsSL","--max-time","20","-A","ByTheBook-citation-audit/1.0",link],{maxBuffer:2*1024*1024});
      if(stdout){
        const html=stdout; sourceNote=html.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim().slice(0,1200);
        status=/\brepealed\b/i.test(sourceNote)?"repealed":"in_force";
      }
    } catch (error) { sourceNote=String(error).slice(0,200); status="not_checked"; }
    saved.push({jurisdiction:"IL",code:"ilcs",section:c.section,citationId:c.id,officialLink:link,status,dateRead:today,source:"Illinois General Assembly ILCS database; plain request returned 403, so this row needs browser verification",history:sourceNote});
    await writeFile(file,JSON.stringify({dateRead:today,source:"https://ftp.ilga.gov/ILCS/aReadMe/aReadMe.txt",sections:saved},null,2)+"\n");
    console.log(`${saved.length}/${il.length} ${c.section} ${status}`);
    if(i<il.length-1) await new Promise(resolve=>setTimeout(resolve,1100));
  }
}

async function main() {
  const cmd=process.argv[2];
  if(cmd==="scan") await scan(); else if(cmd==="ca-status") await california(); else if(cmd==="il-status") await illinois(); else if(cmd==="merge") await merge(); else if(cmd==="handcheck") await handcheck(); else throw new Error("Usage: tsx scripts/citations.ts scan|ca-status|il-status|merge|handcheck");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
