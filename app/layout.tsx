import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {title:"Sticker Club · Vote tactile",description:"Le vote des visuels sur écran tactile, par la Digital Factory.",icons:{icon:"/favicon.svg"}};
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="fr"><body>{children}</body></html>}
