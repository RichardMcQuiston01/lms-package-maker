; Adds a checked "Donate" checkbox to the installer's last page. Ticked, it opens the
; link in the default browser when Finish is clicked.
!macro customHeader
  !define MUI_FINISHPAGE_SHOWREADME "https://ko-fi.com/mcqforyoudesign"
  !define MUI_FINISHPAGE_SHOWREADME_TEXT "Donate to support this project and others at https://ko-fi.com/mcqforyoudesign"
!macroend
