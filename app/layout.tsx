import "./globals.css"
import React from "react"

export const metadata = {
  title: "Chess Premium",
  description: "Interactive chess app",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  )
}
