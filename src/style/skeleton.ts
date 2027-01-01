import type { GuildModel } from '../mode';

/** Whose page it is. Each has its own style files on GameBanana. */
export type Kind = 'Member' | GuildModel;

const escape = (value: string): string => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

/** An empty copy of a page as GameBanana builds it, for a style by its members to work on. It has no texts, so no fonts are loaded for it. */
export function skeleton(gameBananaCss: string[], kind: Kind): string {
  const member = kind === 'Member';
  const part = (id: string, inner: string) => `<module id="${id}Module" class="PageModule StrangeBerryModule ${member ? 'MemberProfileModule ' : ''}${id}Module">${inner}</module>`;
  const headline = '<overlay id="Headline"><hWrapper><h1 id="PageTitle"></h1></hWrapper></overlay>';
  const links = gameBananaCss.map((href) => `<link rel="stylesheet" href="${escape(href)}">`).join('');
  const parts = [
    part('Identity', '<div class="Content"><div class="UserTitle"></div></div>'),
    part('CoreStats', '<h2></h2><div class="Content"><p></p></div>'),
    part('SubFeed', '<h2><a href="#x"></a></h2><div class="Content"><a href="#y"></a><button class="GreyButton"><span></span></button></div>'),
  ].join('');
  return `<!DOCTYPE html><html lang="en" class="${kind} Profile GuestUser" id="${kind}_Profile"><head>${links}</head><body class="site-gamebanana">
    <wrapper id="BodyWrapper"><header id="PrimaryNav"></header>${member ? headline : ''}
    <section id="MainContent"><wrapper id="MainContentWrapper">${member ? '' : headline}<div id="ContentGrid"><row><column class="xs-12 sm-6 md-6 lg-4">${parts}</column></row></div></wrapper></section>
    </wrapper></body></html>`;
}
