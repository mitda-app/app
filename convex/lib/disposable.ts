// Throwaway email providers, refused at sign-in (convex/email.ts, docs/tech/AUTH.md "Email limits").
// shortcut: a static list of the common ones; new throwaway domains appear daily, so extend it when they show up in the
// admin alerts (or swap in a maintained list if abuse grows).
const DOMAINS = new Set(
  `
0-mail.com 0815.ru 10mail.org 10minutemail.co.uk 10minutemail.com 10minutemail.de 10minutemail.net 10minutemail.org
1secmail.com 1secmail.net 1secmail.org 20minutemail.com 20minutemail.it 2prong.com 30minutemail.com
3d-painting.com 4warding.com 4warding.net 4warding.org 60minutemail.com 675hosting.com 6paq.com 7tags.com 99experts.com
abyssmail.com afrobacon.com agedmail.com ajaxapp.net amilegit.com anonbox.net anonymbox.com antichef.com antichef.net
antispam.de armyspy.com baxomale.ht.cx beefmilk.com binkmail.com bio-muesli.net bobmail.info bodhi.lawlita.com
bofthew.com boun.cr bouncr.com brefmail.com bsnow.net bspamfree.org bugmenot.com bumpymail.com
burnermail.io casualdx.com chammy.info cheatmail.de chogmail.com choicemail1.com clrmail.com
cool.fr.nf correo.blogos.net cosmorph.com courriel.fr.nf courrieltemporaire.com cubiclink.com curryworld.de
cuvox.de dacoolest.com dandikmail.com dayrep.com dcemail.com deadaddress.com deadspam.com despam.it despammed.com
devnullmail.com dfgh.net digitalsanctuary.com discard.email discardmail.com discardmail.de disposableaddress.com
disposableemailaddresses.com disposableinbox.com dispose.it disposeamail.com dispostable.com dodgeit.com dodgit.com
donemail.ru dontreg.com dontsendmespam.de drdrb.com drdrb.net dropmail.me dudmail.com dump-email.info dumpandjunk.com
dumpmail.de dumpyemail.com e4ward.com easytrashmail.com einrot.com email60.com emaildienst.de emailgo.de emailias.com
emailigo.de emailinfive.com emailisvalid.com emaillime.com emailmiser.com emailondeck.com emailsensei.com
emailtemporanea.com emailtemporanea.net emailtemporar.ro emailtemporario.com.br emailthe.net emailtmp.com emailto.de
emailwarden.com emailx.at.hm emailxfer.com emeil.in emeil.ir emz.net enterto.com ephemail.net etranquil.com
etranquil.net etranquil.org evopo.com explodemail.com fakeinbox.com fakeinformation.com fakemail.fr fakemailgenerator.com
fakemailz.com fastacura.com fastchevy.com fastchrysler.com fastkawasaki.com fastmazda.com fastmitsubishi.com
fastnissan.com fastsubaru.com fastsuzuki.com fasttoyota.com fastyamaha.com fightallspam.com filzmail.com fizmail.com
fleckens.hu flyspam.com frapmail.com friendlymail.co.uk fuckingduh.com fudgerub.com garliclife.com get1mail.com
get2mail.fr getairmail.com getmails.eu getnada.com getonemail.com gishpuppy.com gmailnator.com goemailgo.com
gotmail.net gotmail.org gowikibooks.com gowikicampus.com greensloth.com grr.la gsrv.co.uk guerillamail.biz
guerillamail.com guerillamail.de guerillamail.net guerillamail.org guerrillamail.biz guerrillamail.com guerrillamail.de
guerrillamail.info guerrillamail.net guerrillamail.org guerrillamailblock.com gustr.com h.mintemail.com h8s.org
haltospam.com harakirimail.com hatespam.org herp.in hidemail.de hidzz.com hmamail.com hochsitze.com hopemail.biz
hulapla.de ieatspam.eu ieatspam.info ieh-mail.de ihateyoualot.info imails.info inbax.tk inbox.si
inboxalias.com inboxclean.com inboxclean.org incognitomail.com incognitomail.net incognitomail.org insorg-mail.info
ipoo.org jetable.com jetable.fr.nf jetable.net jetable.org jnxjn.com jourrapide.com junk1e.com
kasmail.com kaspop.com keepmymail.com killmail.com killmail.net kir.ch.tc klassmaster.com klzlk.com koszmail.pl
kurzepost.de lawlita.com letthemeatspam.com lhsdv.com lifebyfood.com link2mail.net litedrop.com lol.ovpn.to
lookugly.com lopl.co.cc lortemail.dk lr78.com lroid.com lukop.dk m21.cc mail-filter.com mail-temporaire.fr
mail.mezimages.net mail.tm mail1a.de mail21.cc mail2rss.org mail333.com mail4trash.com mailbidon.com
mailcatch.com maildrop.cc maildx.com maileater.com mailexpire.com mailfa.tk mailforspam.com mailfreeonline.com
mailguard.me mailimate.com mailin8r.com mailinater.com mailinator.com mailinator.net mailinator.org mailinator2.com
mailincubator.com mailismagic.com mailme.ir mailme.lv mailme24.com mailmetrash.com mailmoat.com mailnator.com
mailnesia.com mailnull.com mailpoof.com mailsac.com mailscrap.com mailsiphon.com mailslite.com
mailtemp.info mailtemporaire.com mailtemporaire.fr mailtothis.com mailzilla.com mailzilla.org makemetheking.com
manybrain.com mbx.cc mega.zik.dj meinspamschutz.de meltmail.com messagebeamer.de mezimages.net mierdamail.com
migmail.pl mintemail.com mohmal.com moncourrier.fr.nf monemail.fr.nf monmail.fr.nf mt2009.com mt2014.com mt2015.com
mx0.wwwnew.eu mycleaninbox.net mypartyclip.de myphantomemail.com mysamp.de mytemp.email mytempemail.com
mytempmail.com mytrashmail.com nada.email nepwk.com nervmich.net nervtmich.net netmails.com netmails.net
neverbox.com nice-4u.com nobulk.com noclickemail.com nogmailspam.info nomail.xl.cx nomail2me.com nomorespamemails.com
nospam.ze.tc nospam4.us nospamfor.us nospammail.net notmailinator.com nowmymail.com nurfuerspam.de nwldx.com
objectmail.com obobbo.com odnorazovoe.ru oneoffemail.com onewaymail.com opayq.com ordinaryamerican.net
ovpn.to owlpic.com pjjkp.com plexolan.de pookmail.com privy-mail.com proxymail.eu
prtnx.com punkass.com putthisinyourspamdatabase.com quickinbox.com rcpt.at receiveee.com recode.me
recursor.net regbypass.com rejectmail.com rhyta.com rklips.com rmqkr.net rppkn.com rtrtr.com s0ny.net
safetymail.info safetypost.de sandelf.de saynotospams.com schafmail.de selfdestructingmail.com sendspamhere.com
sharklasers.com shieldedmail.com shiftmail.com shitmail.me shortmail.net skeefmail.com slaskpost.se
slopsbox.com smashmail.de smellfear.com snakemail.com sneakemail.com snkmail.com sofimail.com sofort-mail.de
sogetthis.com soodonims.com spam.la spam.su spam4.me spamail.de spambob.com spambob.net spambob.org spambog.com
spambog.de spambog.ru spambox.info spambox.us spamcannon.com spamcannon.net spamcero.com spamcon.org spamcorptastic.com
spamcowboy.com spamcowboy.net spamcowboy.org spamday.com spamex.com spamfree24.com spamfree24.de spamfree24.eu
spamfree24.info spamfree24.net spamfree24.org spamgourmet.com spamgourmet.net spamgourmet.org spamherelots.com
spamhereplease.com spamhole.com spamify.com spaminator.de spamkill.info spaml.com spaml.de spammotel.com spamobox.com
spamoff.de spamslicer.com spamspot.com spamthis.co.uk spamthisplease.com spamtrail.com spamtroll.net speed.1s.fr
superrito.com superstachel.de suremail.info sweetxxx.de tafmail.com tagyourself.com teewars.org teleworm.com
teleworm.us temp-mail.io temp-mail.org temp-mail.ru tempail.com tempalias.com tempe-mail.com tempemail.biz
tempemail.co.za tempemail.com tempemail.net tempinbox.co.uk tempinbox.com tempmail.de tempmail.dev tempmail.eu
tempmail.it tempmail.net tempmail.plus tempmail2.com tempmaildemo.com tempmailer.com tempmailer.de tempmailo.com
tempomail.fr temporarily.de temporarioemail.com.br temporaryemail.net temporaryemail.us temporaryforwarding.com
temporaryinbox.com temporarymailaddress.com tempr.email tempsky.com tempthe.net tempymail.com thanksnospam.info
thankyou2010.com thisisnotmyrealemail.com throam.com throwam.com throwawayemailaddress.com throwawaymail.com tilien.com
tmail.ws tmailinator.com tmpeml.com tmpmail.net tmpmail.org toiea.com tradermail.info trash-amil.com trash-mail.at
trash-mail.com trash-mail.de trash2009.com trash2010.com trash2011.com trashdevil.com trashdevil.de trashemail.de
trashinbox.com trashmail.at trashmail.com trashmail.de trashmail.io trashmail.me trashmail.net trashmail.org
trashmail.ws trashmailer.com trashymail.com trashymail.net trbvm.com trialmail.de trillianpro.com turual.com
twinmail.de tyldd.com uggsrock.com upliftnow.com uplipht.com venompen.com veryrealemail.com viditag.com viewcastmedia.com
viewcastmedia.net viewcastmedia.org vomoto.com vpn.st vsimcard.com vubby.com walala.org walkmail.net webemail.me
webm4il.info weg-werf-email.de wegwerf-email-addressen.de wegwerf-email.de wegwerf-emails.de wegwerfadresse.de
wegwerfemail.com wegwerfemail.de wegwerfmail.de wegwerfmail.info wegwerfmail.net wegwerfmail.org wh4f.org whyspam.me
willselfdestruct.com winemaven.info wronghead.com wuzup.net wuzupmail.net wwwnew.eu xagloo.com xemaps.com xents.com
xmaily.com xoxy.net yep.it yogamaven.com yopmail.com yopmail.fr yopmail.net youmailr.com ypmail.webarnak.fr.eu.org
yuurok.com zehnminuten.de zehnminutenmail.de zippymail.info zoaxe.com zoemail.org
  `
    .split(/\s+/)
    .filter(Boolean),
);

/** True for an address at a known throwaway provider, subdomains included (x.mailinator.com). */
export function isDisposable(email: string) {
  const parts = email.trim().toLowerCase().split('@').pop()!.split('.');
  return parts.some((_, i) => i < parts.length - 1 && DOMAINS.has(parts.slice(i).join('.')));
}
