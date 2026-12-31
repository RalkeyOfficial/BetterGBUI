const escape = (value: string): string => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
const part = (id: string, inner: string): string => `<module id="${id}Module" class="PageModule StrangeBerryModule MemberProfileModule ${id}Module">${inner}</module>`;

/** An empty copy of a profile as GameBanana builds it, for a member's style to work on. It has no texts, so no fonts are loaded for it. */
export function skeleton(gameBananaCss: string[], style: string): string {
  const links = [...gameBananaCss, style].map((href) => `<link rel="stylesheet" href="${escape(href)}">`).join('');
  const parts = [
    part('Identity', '<div class="Content"><div class="UserTitle"></div></div>'),
    part('CoreStats', '<h2></h2><div class="Content"><p></p></div>'),
    part('SubFeed', '<h2><a href="#x"></a></h2><div class="Content"><a href="#y"></a><button class="GreyButton"><span></span></button></div>'),
  ].join('');
  return `<!DOCTYPE html><html lang="en" class="Member Profile GuestUser" id="Member_Profile"><head>${links}</head><body class="site-gamebanana">
    <wrapper id="BodyWrapper"><header id="PrimaryNav"></header><overlay id="Headline"><hWrapper><h1 id="PageTitle"></h1></hWrapper></overlay>
    <section id="MainContent"><wrapper id="MainContentWrapper"><div id="ContentGrid"><row><column class="xs-12 sm-6 md-6 lg-4">${parts}</column></row></div></wrapper></section>
    </wrapper></body></html>`;
}
