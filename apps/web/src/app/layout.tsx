import type { Metadata } from "next";
import "./globals.css";
import { QueryProvider } from "@/components/providers/query-provider";
import { RedesignShell } from "@/components/shell/redesign-shell";

export const metadata: Metadata = {
  title: "ModelGate",
  description: "Local-first multi-model AI workspace for token plans.",
};

const themeInitScript = `(function(){try{var raw=window.localStorage.getItem('modelgate.preferences');if(!raw)return;var p=JSON.parse(raw);if(!p||typeof p!=='object')return;var t=p.theme;if(t==='dark'||t==='light'){document.documentElement.classList.toggle('dark',t==='dark');document.documentElement.dataset.theme=t;}var l=p.language;if(l==='zh'||l==='en'){document.documentElement.lang=l==='zh'?'zh-CN':'en';document.documentElement.dataset.lang=l;}}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <QueryProvider>
          <RedesignShell>{children}</RedesignShell>
        </QueryProvider>
      </body>
    </html>
  );
}
