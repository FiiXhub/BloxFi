import { NextRequest, NextResponse } from 'next/server';

/**
 * Global Edge Security Middleware — BloxFi.id
 * Memblokir scanner exploit/malware, path traversal, dan bot berbahaya
 * sebelum request menyentuh App Router atau API handlers.
 */
const BLOCKED_PATH_RE =
  /(\/\.(env|git|hg|svn|htaccess|htpasswd|DS_Store|aws|ssh)|\/wp-(admin|login|content|includes)|\/xmlrpc\.php|\/phpmyadmin|\/pma|\/adminer|\/cgi-bin|\/vendor\/phpunit|\/eval-stdin\.php|\/shell\.php|\/config\.php|\.\.\/|\.\.%2f|%2e%2e)/i;

const BLOCKED_UA_RE =
  /(sqlmap|nikto|acunetix|nessus|openvas|masscan|zgrab|wpscan|dirbuster|gobuster|nuclei|hydra|medusa|havij|netsparker|burpsuite)/i;

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const fullTarget = `${pathname}${search}`;

  if (BLOCKED_PATH_RE.test(fullTarget)) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  const ua = req.headers.get('user-agent') || '';
  if (ua && BLOCKED_UA_RE.test(ua)) {
    return new NextResponse('Forbidden', { status: 403 });
  }

  // Tolak query string SQL injection klasik yang sangat eksplisit di API publik
  if (
    pathname.startsWith('/api/') &&
    /(\bunion\s+select\b|\bdrop\s+table\b|\binformation_schema\b|\bsleep\s*\(\s*\d+\s*\)|\bbenchmark\s*\()/i.test(
      decodeURIComponent(search || '').replace(/\+/g, ' ')
    )
  ) {
    return NextResponse.json({ error: 'Permintaan diblokir oleh firewall.' }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png).*)'],
};
