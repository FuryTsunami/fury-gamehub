!macro NSIS_HOOK_POSTINSTALL
  CreateShortcut "$DESKTOP\Fury GameHub.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
!macroend
!macro NSIS_HOOK_POSTUNINSTALL
  Delete "$DESKTOP\Fury GameHub.lnk"
!macroend
