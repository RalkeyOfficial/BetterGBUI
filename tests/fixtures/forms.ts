// A made-up copy of GameBanana's form for a new mod, built like the real one. Its scripts add what the real ones add.
import { createHash } from 'node:crypto';

const SITE = 'http://localhost:17200';
const WEBFILES = 'http://webfiles.localhost:17200';
/** What has to come along with an upload, by the name of its field. */
export const UPLOAD_TOKENS = { d: 'made-up-token-for-pictures', sdpid: 'made-up-token-for-files' };

/** The name of a part's fields, which on GameBanana says nothing either. */
export const nameOf = (id: string): string => createHash('md5').update(`made up ${id}`).digest('hex');

const N = Object.fromEntries(['SubmissionAuthors', 'Screenshots', 'Files', 'EmbeddedMedia', 'AlternateFileSources', 'Tags', 'Requirements'].map((id) => [id, nameOf(id)]));
type Options = [value: string, label: string][];

const part = (id: string, title: string, about: string, body: string, kind = 'OptionalInput', state = '') => `
  <fieldset id="${id}" class="${kind}">
    <legend><span class="Title">${title}</span>${state}</legend>
    ${about && `<div class="InputHelp">${about}</div>`}
    <div class="InputWrapper${state.includes('Lock') ? ' RedColor' : ''}">${body}</div>
    <wrapper class="InputWatchersWrapper"></wrapper>
  </fieldset>`;
const needed = (id: string, title: string, about: string, body: string, kind = '') =>
  part(id, title, about, body, `${kind} RequiredInput`, '<stateLabel class="RequiredInput"><span>Required</span></stateLabel>');
const locked = (id: string, title: string, about: string, unlock: string) =>
  part(id, title, about, `You must unlock the <a href="${SITE}/members/settings/unlocks/1000001#${id}">${unlock} Unlock</a><div class="BananaTip">A tip.</div> to access this!`, 'OptionalInput RestrictedInput', '<spriteIcon class="MiscIcon RedLockIcon"></spriteIcon>');

const line = (id: string, max: number) => `<input type="text" name="${nameOf(id)}" value="" size="30" maxlength="${max}">`;
const editor = (id: string) => `
  <div class="Editor"><button type="button" title="Bold"></button><div class="RichText" contenteditable></div>
  <textarea id="${nameOf(id)}" name="${nameOf(id)}"></textarea>
  <label><input type="checkbox" class="DisableAutomaticHtmlCleanupToggle">Disable automatic HTML cleanup</label>
  <input type="text" placeholder="Username..."></div>`;
const one = (id: string, now: string, options: Options) => `
  <div class="AdvancedElement_Switch Inline"><ul>${options.map(([value, label]) => `<li class="ButtonLike ${value === now ? 'Selected' : ''}" data-value="${value}"><spriteIcon></spriteIcon><span>${label}</span></li>`).join('')}</ul>
  <input type="hidden" name="${nameOf(id)}" value="${now}"></div>`;
const choose = (name: string, now: string, options: Options, more = '') =>
  `<select name="${name}" ${more}>${options.map(([value, label]) => `<option value="${value}" ${value === now ? 'selected' : ''}>\n ${label} </option>`).join('')}</select>`;
const uploads = (id: string, list: string) => `
  <input style="display:none" id="${nameOf(id)}_FileInput" type="file" multiple><button id="${nameOf(id)}_FileSelector" type="button">Select files</button>
  <div id="${nameOf(id)}_Message" class="UploadMessage"></div><ul id="${nameOf(id)}_UploadedFiles" class="${list}"></ul>
  <input type="hidden" name="${nameOf(id)}" id="${nameOf(id)}">`;
const limits = (...lines: string[]) => `<ul class="InputRequirements">${lines.map((said) => `<li>${said}</li>`).join('')}</ul>`;

const ON_OFF: Options = [['true', 'Enabled'], ['false', 'Disabled']];
const RIGHT: Options = [['yes', 'Yes'], ['no', 'No'], ['ask', 'Ask']];
const RIGHT_SAME: Options = [...RIGHT, ['only_if_same', 'Only if they allow the same']];
const RATINGS: Options = [
  ['cp', 'Crude or Profane'], ['st', 'Sexual Themes'], ['sc', 'Sexual Content'], ['bg', 'Blood and Gore'], ['au', 'Alcohol Use'],
  ['tu', 'Tobacco Use'], ['du', 'Drug Use'], ['ps', 'Flashing Lights &amp; Patterns'], ['sa', 'Skimpy Attire'], ['lp', 'Lewd Angles &amp; Poses'],
  ['pn', 'Partial Nudity'], ['nu', 'Full Nudity'], ['iv', 'Intense Violence'], ['ft', 'Fetishistic'], ['rp', 'Rating Pending'],
];
const AREAS = ['art', 'code', 'audio', 'concept', 'profile'];
const LEVELS = ['na', 'no', 'mi', 'mo', 'ma'];
const LICENSE = nameOf('LicenseChecklist');
const MODES: Options = [['enable_all', 'Enable all (including future mod managers)'], ['disable_all', 'Disable all']];
/** A game that has mod managers, such as Genshin Impact. Their form offers to choose some of them. */
const MANAGED = 11;
const MANAGERS: Options = [['mm1', 'Blue Manager'], ['mm2', "Ann's &lt;Folder&gt;"], ['mm3', 'JASM+']];
const mode = ([value, label]: Options[number]) => `<input type="radio" id="OCMMSupportMode_${value}" name="${nameOf('OCMMSupport')}[mode]" value="${value}" class="OCMMSupportMode"/><label for="OCMMSupportMode_${value}">${label}</label>`;
const managers = `<li>${mode(['enable_specific', 'Only selected mod managers'])}<ul class="CheckboxList OCMMSupportManagerList IsHidden">${MANAGERS.map(([value, label]) => `
  <li><input type="checkbox" id="OCMMSupportManager_${value}" name="${nameOf('OCMMSupport')}[managers][]" value="${value}" /><label for="OCMMSupportManager_${value}"><img class="OCMMSupportManagerIcon" src="${SITE}/pictures/${value}.png" alt=""/> ${label} <a href="${SITE}/tools/${value.slice(2)}" target="_blank"><spriteicon class="EditorIcon LinkIcon"></spriteicon></a></label></li>`).join('')}</ul></li>`;

const parts = (game: number) => [
  needed('Name', 'Mod Title', 'A short name that says what it is.', line('Name', 50)),
  needed('Category', 'Category', 'Is your game missing? <a href="/games/add">Add it</a> first.', `
    <div class="GameCategory"><input type="text"><ul class="Options"><li data-id="1">Celeste</li><li data-id="2">Sonic</li><li data-id="3">Zelda</li></ul>
    <input type="hidden" id="${nameOf('Category')}" name="${nameOf('Category')}" value="${game}"></div>
    <div class="ChildCategory"><input type="hidden" id="${nameOf('Category')}_chld" name="${nameOf('Category')}_chld" value="0"></div>`),
  needed('Article', 'Body', 'The main text.', editor('Article'), 'ContentEditableEditor'),
  part('Description', 'Subtitle', 'A short line above the text.', line('Description', 200)),
  part('CommentInstructions', 'Comment Instructions', 'What people should comment on.', editor('CommentInstructions'), 'ContentEditableEditor OptionalInput'),
  part('ContentRatings', 'Content Ratings', 'Choose all that fit.', `<ul class="CheckboxList">${RATINGS.map(([value, label], i) => `<li><input type="checkbox" id="${nameOf('ContentRatings')}[]${i}" name="${nameOf('ContentRatings')}[]" value="${value}"><label for="${nameOf('ContentRatings')}[]${i}">\n ${label} </label></li>`).join('')}</ul>`, 'Checkboxes OptionalInput'),
  needed('Ported', 'Is this a port?', 'Whether it comes from another game.', one('Ported', '', [['true', 'Yes, this Mod is a full or partial port'], ['false', 'No, this Mod is original or based on content from this game']])),
  needed('WhoIsTheCreator', 'Did you create this Mod?', 'Did you make it, or help to make it?', one('WhoIsTheCreator', '', [['true', 'Yes'], ['false', 'No']])),
  needed('SubmissionAuthors', 'Authors', 'Everyone who made something in it.', '<ul id="AuthorGroupsList"></ul><button type="button" id="AddAuthorGroup">Add Author Group</button>'),
  part('Studio', 'Studio', 'The studio it is from.', choose(nameOf('Studio'), '0', [['0', 'Non-studio']])),
  part('ContributingStudios', 'Contributing Studios', 'Studios that helped.', choose(`${nameOf('ContributingStudios')}[]`, '', [['11', '"Pixel" Makers'], ['12', 'Studio &lt;3'], ['13', 'Team Blue']], 'multiple size="10"')),
  part('License', 'License', 'What others may do with it.', editor('License'), 'ContentEditableEditor OptionalInput'),
  part('LicenseChecklist', 'License Checklist', '', `
    <label><input id="ChecklistEnabler" type="checkbox" name="${LICENSE}[_bIsEnabled]" value="true"><span>Enable</span></label>
    ${choose(`${LICENSE}[_aOptions][0]`, 'yes', [['yes', 'Yes']], 'disabled')}
    ${[RIGHT, RIGHT_SAME, RIGHT_SAME, RIGHT_SAME, RIGHT_SAME, RIGHT, RIGHT].map((options, i) => choose(`${LICENSE}[_aOptions][${i + 1}]`, i === 5 ? 'no' : 'ask', options)).join('')}`),
  needed('Screenshots', 'Screenshots', `Pictures of your Mod. ${limits('Allowed size per image: 6.1 MB', 'Allowed dimensions: 400 x 100 px to 2560 x 2048 px', 'Allowed formats: jpg, jpeg, gif, png', 'Minimum required images: 2', 'Maximum allowed images: 50')}`, uploads('Screenshots', 'UploadedFiles')),
  needed('Files', 'Files', `The first file is the main download. ${limits('Maximum allowed size: 1.6 GB', 'Allowed file formats: zip, rar, 7z, bnp, json')}`, uploads('Files', 'AdvancedUploadedFiles')),
  part('EmbeddedMedia', 'Video, GIFs & 3D Models', 'A video shows more than a picture.', '<ul></ul><button type="button" class="AddButton">Add</button>', 'OptionalInput', '<stateLabel class="RecommendedInput"><span>Recommended</span></stateLabel>'),
  locked('PortfolioImage', 'Custom Portfolio Image', 'Another picture for your portfolio.', 'Portfolio'),
  part('AlternateFileSources', 'Alternate File Sources', 'Other places to download it.', '<ul></ul><button type="button" class="AddButton">Add URL</button>'),
  part('Tags', 'Tags', 'Words to find it by.', '<div class="AvailableTags"><div></div></div><div class="SelectedTags"><ul></ul></div><label>Custom Tag: <input type="text" class="Title"><input type="text" class="Value"></label>'),
  part('InstallationInstructions', 'Installation Instructions', 'How to install it.', editor('InstallationInstructions'), 'ContentEditableEditor OptionalInput'),
  part('Requirements', 'Requirements', 'What it needs to work.', '<ul></ul><button type="button" class="AddButton">Add Requirement</button>'),
  needed('AiUsage', 'AI Usage', 'Where AI was used, and how much.', `<table>${AREAS.map((area) => `<tr><td>${area}</td>${LEVELS.map((level) => `<td><input type="radio" id="AiUsage_${area}_${level}" name="${nameOf('AiUsage')}[${area}]" value="${level}"><label for="AiUsage_${area}_${level}"></label></td>`).join('')}</tr>`).join('')}</table>`),
  part('Contest', 'Contest', 'The contest it is for.', choose(nameOf('Contest'), '0', [['0', 'Non-contest']])),
  part('Version', 'Version', '', line('Version', 15)),
  part('Jam', 'Jam', 'The jam it is for.', choose(nameOf('Jam'), '0', [['0', 'Non-jam'], ['21', '(OPEN) Winter Jam (ID: 21)'], ['22', 'Summer Jam (ID: 22)']])),
  part('DevNotes', 'DevNotes', 'How you made it.', editor('DevNotes'), 'ContentEditableEditor OptionalInput'),
  part('Wip', 'WiP', 'The WiP it comes from.', choose(nameOf('Wip'), '0', [['0', 'No associated WiP']])),
  part('Project', 'Project', 'The project it comes from.', choose(nameOf('Project'), '0', [['0', 'No associated Project']])),
  part('Status', 'Access', 'When <strong>Private</strong>, only some can open it.', one('Status', '0', [['0', 'Public'], ['2', 'Private']])),
  part('DonateToggle', 'Donations', 'Shows your ways to donate.', one('DonateToggle', 'false', ON_OFF)),
  part('DonateRipeToggle', 'Donate Ripe Promo', 'Shows a button for Ripe.', one('DonateRipeToggle', 'true', ON_OFF)),
  part('TableOfContentsToggle', 'Table Of Contents', 'Made from the headings in the text.', one('TableOfContentsToggle', 'false', ON_OFF)),
  locked('AnalyticsToggle', 'Analytics', 'Counts visits.', 'Analytics'),
  part('IssuesToggle', 'Issues', 'Whether people can report issues.', one('IssuesToggle', 'true', ON_OFF)),
  part('CommentsMode', 'Comments Mode', 'Who can comment.<br>Hidden hides them all.', one('CommentsMode', 'open', [['open', 'Open'], ['buddies', 'Buddies'], ['creator', 'Authors'], ['locked', 'Locked'], ['hidden', 'Hidden']])),
  locked('PortfolioToggle', 'Portfolio Inclusion', 'Shows it in your portfolio.', 'Portfolio'),
  locked('DownloadLogMode', 'Download Log', 'Shows who downloaded it.', 'Download Logs'),
  part('PaidContent', 'Paid Content', 'Whether some of it costs money.', one('PaidContent', 'free', [['free', 'Free'], ['freemium', 'Freemium'], ['paid', 'Paid']])),
  part('OCMMSupport', '1-Click Support', 'Which programs can install it.', `<div class="OCMMSupport"><ul class="RadioList OCMMSupportModes">${MODES.map((one) => `<li>${mode(one)}</li>`).join('')}${game === MANAGED ? managers : ''}</ul></div>`),
];

/** GameBanana's own file with helpers, which the scripts inside the page need. */
export const GENERIC = `
function $(p_sSelector) {
  return {
    data: function () {},
    fileupload: function () {},
    css: function () {},
    append: function (p_sHtml) { document.querySelector(p_sSelector).insertAdjacentHTML("beforeend", p_sHtml); },
    click: function (p_fDo) { document.querySelectorAll(p_sSelector).forEach(function (_o) { _o.addEventListener("click", p_fDo); }); }
  };
}
function aValuesIn(p_oElement) {
  return Array.from(p_oElement.querySelectorAll("input"))
    .filter(function (_o) { return _o.name && (_o.type !== "checkbox" || _o.checked); })
    .map(function (_o) { return { name: _o.name, value: _o.value }; });
}`;

/** GameBanana's own file that looks for ad blockers, which some of those block. */
export const DETECTOR = 'window.blockAdBlock = { onDetected: function () { return this; }, onNotDetected: function () { return this; } };';
const CHECK = `
  function adBlockDetected() { $("#AdBlockAppealModule").css("display", "flex"); }
  if (typeof blockAdBlock === 'undefined') { adBlockDetected(); } else { blockAdBlock.onDetected(adBlockDetected).onNotDetected(function () {}); }`;

const ACTIONS = '<option readonly>&lt; select &gt;</option><option value="1">Required</option><option value="2">Recommended</option>';
const STATES = `<option readonly>&lt; select &gt;</option>${['Installed', 'Uninstalled', 'Present', 'Absent', 'Enabled', 'Disabled', 'On', 'Off', 'True', 'False'].map((state, i) => `<option value="${i + 1}">${state}</option>`).join('')}`;

const SCRIPT = `
  var g_sInputName = "${N.SubmissionAuthors}";
  $("#AuthorGroupsList").append('<li class="Template"><input type="text" class="AuthorGroupName"/><input type="hidden" class="AuthorUserid"/><input type="text" class="AuthorName"/></li>');
  ["Key Authors", "Original Authors", "Contributors", "Special Thanks"].forEach(function (_sGroup, _i) {
    var _sName = g_sInputName + "[" + (_i + 1) + "]";
    $("#AuthorGroupsList").append('<li><input type="text" name="' + _sName + '[group_name]" value="' + _sGroup + '"/>' +
      '<input type="hidden" name="' + _sName + '[author_userids][]"/><input type="text" name="' + _sName + '[author_names][]"/>' +
      '<input type="text" name="' + _sName + '[author_offsite_urls][]"/><input type="text" name="' + _sName + '[author_roles][]"/></li>');
  });
  $("#${N.Screenshots}_FileInput").data("_nFileSlots", 50);
  $("#${N.Screenshots}_FileInput").data("_nCurrentUploadedFiles", 0);
  $("#${N.Screenshots}_FileInput").fileupload({
    formData: {
      "d": "${UPLOAD_TOKENS.d}"
    },
    url: "/responders/jfu"
  });
  $(".Submit button[type=submit]").click(function () {
    document.getElementById("${N.Screenshots}").value = JSON.stringify(aValuesIn(document.getElementById("${N.Screenshots}_UploadedFiles")));
  });
  $("#${N.Files}_FileInput").data("_nFileSlots", 20);
  $("#${N.Files}_FileInput").data("_nCurrentUploadedFiles", 0);
  $("#${N.Files}_FileInput").fileupload({
    formData: {
      "sdpid": "${UPLOAD_TOKENS.sdpid}"
    },
    url: "/responders/jfuare",
    maxChunkSize: 1048576
  });
  $(".Submit button[type=submit]").click(function () {
    document.getElementById("${N.Files}").value = JSON.stringify(Array.from(document.querySelectorAll("#${N.Files}_UploadedFiles li")).map(aValuesIn));
  });
  $("#EmbeddedMedia ul").append('<li><input placeholder="URL or Embed Code..." name="${N.EmbeddedMedia}[]" type="text" value=""/></li>');
  $("#AlternateFileSources ul").append('<li><input class="Url" name="${N.AlternateFileSources}[_aUrls][]" type="text" value=""/><input class="Description" name="${N.AlternateFileSources}[_aDescriptions][]" type="text" value=""/></li>');
  $("#Tags .SelectedTags ul").data("handle", ".SortHandle");
  function vInsertSelectedTag(p_sTag) {
    var _sRow = '<li><span>' + p_sTag + '</span><input type="hidden" name="${N.Tags}[]" value="' + p_sTag + '"/></li>';
    $("#Tags .SelectedTags ul").append(_sRow);
  }
  $("#Requirements ul").append('<li><input class="Description" name="${N.Requirements}[_aDescriptions][]" type="text"/><input class="Url" name="${N.Requirements}[_aUrls][]" type="text"/>' +
    '<select class="Action" name="${N.Requirements}[_aActions][]">${ACTIONS}</select><select class="ActionRecommendation" name="${N.Requirements}[_aActionRecommendations][]">${STATES}</select></li>');`;

/** Adds a script to the page, as statistics and advertisements do. */
const call = (path: string) => `document.head.append(Object.assign(document.createElement("script"), { src: "${SITE}${path}" }));`;

const shell = (title: string, content: string, scripts = '') => `<!DOCTYPE html>
<html lang="en"><head><title>${title}</title><link rel="stylesheet" href="${WEBFILES}/css/Main.css?1">
<script>window.dataLayer = window.dataLayer || []; ${call('/statistics.js')}</script>
<script>if (!window.adshield) { ${call('/advertisements.js')} }</script></head>
<body><div id="BodyWrapper"><nav id="PrimaryNav"><a href="/"><img src="${SITE}/pictures/logo.png"></a></nav>
<section id="MainContent"><header id="MainContentHeader"><h1>${title}</h1><nav id="Breadcrumb"><a href="/mods">All</a></nav></header>
<div id="ContentGrid"><module id="AddFormModule"><p class="Description">Please follow the <a href="/wikis/1">Site Rules</a>.</p>
<div class="Content">${content}</div></module></div></section></div>
<script>var g_bIsGuest = false;</script>${scripts}</body></html>`;

/** The names of the parts, in the order of the page. */
export const PARTS = parts(0).map((html) => /id="(\w+)"/.exec(html)![1]!);

/** The page of the form for a new mod. */
export const modForm = (game = 0, token = 'made-up-token'): string =>
  shell('Add Mod', `<form accept-charset="utf-8" class="MainForm" method="post">
    <input type="hidden" name="_%made-up" value="made-up-secret">
    ${parts(game).join('')}
    <fieldset class="Submit"><input type="hidden" name="FormName" value="${token}"><button type="submit">Submit</button></fieldset></form>`,
    `<script src="${WEBFILES}/js/Generic.js?1"></script><script src="${WEBFILES}/js/Bab.js?1"></script><script defer src="${WEBFILES}/StrangeBerry/Static/js/global.js?1"></script><script>${SCRIPT}</script><script>${CHECK}</script>`);

/** What GameBanana says instead of a form. */
export const refusal = (title: string, said: string): string => shell(title, said);

/** A form with one file that is not there. No other script needs it, so nothing else goes wrong. */
export const formWithoutFile = (): string => modForm(19567).replace('</body>', `<script src="${WEBFILES}/js/Missing.js"></script>$&`);

/** A form of which a script inside the page stops halfway. */
export const brokenForm = (): string => modForm(19567).replace('var g_sInputName', 'vNotThere(); $&');

/** A form with a text that starts with an empty line. */
export const textForm = (): string => modForm(19567).replace(`name="${nameOf('Article')}"></textarea>`, `name="${nameOf('Article')}">\n\nAfter an empty line</textarea>`);

/** The form as it comes back when something is wrong, with what GameBanana says at each of these parts. */
export const refusedForm = (game: number, token: string, mistakes: Record<string, string>): string => {
  const said = '<ul class="LogMessages">\n  <li class="RedColor">Woops - something went wrong. Please check the form</li>\n </ul>';
  return Object.entries(mistakes).reduce(
    (html, [id, message]) => html.replace(new RegExp(`(<fieldset id="${id}" class=")([^]*?)(<div class="InputWrapper)`), (_, start, top, end) => `${start}InputHasError ${top}<p class="InputError RedColor">${message}</p>\n${end}`),
    modForm(game, token).replace('<div class="Content">', `${said}\n$&`),
  );
};

/** What GameBanana says about what it got, by the id of the part. Nothing when it takes it. */
export function mistakesIn(entries: [string, string][]): Record<string, string> {
  const all = (id: string, ending = '') => entries.filter(([name]) => name === nameOf(id) + ending).map(([, value]) => value);
  const first = (id: string, ending = '') => all(id, ending)[0]?.trim() ?? '';
  const uploads = (id: string) => (first(id).match(id === 'Files' ? /"_sUploadReceiptId"/g : /"_sTicketId"/g) ?? []).length;
  const article = first('Article').length;
  const isNamed = entries.some(([name, value]) => name.startsWith(nameOf('SubmissionAuthors')) && name.endsWith('[author_names][]') && value.trim());
  const BLANK = 'Field was blank';
  return Object.fromEntries((([
    ['Name', first('Name') === '', BLANK],
    ['Category', !Number(first('Category', '_chld')), 'Category was invalid'],
    ['Article', article < 5 || article > 50_000, 'Value must be between 5 and 50000 characters'],
    ['Ported', first('Ported') === '', BLANK],
    ['WhoIsTheCreator', first('WhoIsTheCreator') === '', BLANK],
    ['SubmissionAuthors', !isNamed, 'No authors were specified!'],
    ['Screenshots', uploads('Screenshots') < 2, 'At least 2 files are required'],
    ['Files', uploads('Files') < 1, 'At least 1 file is required'],
    ['AiUsage', AREAS.some((area) => !LEVELS.includes(first('AiUsage', `[${area}]`))), 'Please select an AI usage level for every mod area.'],
  ]) as [string, boolean, string][]).filter(([, isWrong]) => isWrong).map(([id, , message]) => [id, message]));
}
