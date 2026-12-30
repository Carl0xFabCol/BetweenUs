<?xml version="1.0" encoding="utf-8"?>
<xsl:stylesheet version="3.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html lang="es">
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <title><xsl:value-of select="/rss/channel/title"/> — RSS</title>
        <style>
          body {
            margin: 0;
            padding: 2.5rem 1.25rem 4rem;
            background: #f6f3ec;
            color: #1e1d1b;
            font-family: Georgia, "Times New Roman", serif;
            line-height: 1.65;
          }
          .wrap {
            max-width: 42rem;
            margin: 0 auto;
          }
          .kicker {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 0.72rem;
            letter-spacing: 0.1em;
            text-transform: uppercase;
            color: #9a4e36;
            margin: 0 0 0.5rem;
          }
          h1 {
            font-size: 2.2rem;
            font-weight: 500;
            margin: 0 0 0.5rem;
            letter-spacing: -0.02em;
          }
          .desc {
            color: #57534e;
            margin: 0 0 1.25rem;
          }
          .note {
            background: #ede8dc;
            border-left: 2px solid #9a4e36;
            padding: 0.9rem 1.1rem;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            font-size: 0.9rem;
            margin-bottom: 2.25rem;
          }
          .item {
            border-top: 1px solid rgba(30, 29, 27, 0.14);
            padding: 1.25rem 0;
          }
          .item h2 {
            font-size: 1.3rem;
            font-weight: 500;
            margin: 0 0 0.35rem;
          }
          .item p {
            margin: 0 0 0.4rem;
            color: #43403b;
          }
          .date {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 0.72rem;
            color: #6b655c;
          }
          a {
            color: #1e1d1b;
            text-decoration-color: rgba(30, 29, 27, 0.3);
            text-underline-offset: 0.2em;
          }
          a:hover {
            color: #9a4e36;
            text-decoration-color: #9a4e36;
          }
        </style>
      </head>
      <body>
        <div class="wrap">
          <p class="kicker">RSS Feed</p>
          <h1><xsl:value-of select="/rss/channel/title"/></h1>
          <p class="desc"><xsl:value-of select="/rss/channel/description"/></p>
          <div class="note">
            Copia la dirección de esta página y pégala en tu lector RSS para recibir las entradas diarias automáticamente.
            / Copy this page URL into your RSS reader to subscribe.
          </div>
          <xsl:for-each select="/rss/channel/item">
            <article class="item">
              <h2>
                <a>
                  <xsl:attribute name="href">
                    <xsl:value-of select="link"/>
                  </xsl:attribute>
                  <xsl:value-of select="title"/>
                </a>
              </h2>
              <p><xsl:value-of select="description"/></p>
              <div class="date"><xsl:value-of select="pubDate"/></div>
            </article>
          </xsl:for-each>
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
