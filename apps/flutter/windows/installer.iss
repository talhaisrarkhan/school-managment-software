; Windows installer for Taleem360 (Inno Setup 6) → dist\Taleem360-windows-setup.exe
; Built by .github/workflows/app-release.yml after `flutter build windows --release`:
;   ISCC.exe /DAppVersion=1.2.0 windows\installer.iss            (run from apps\flutter)
; Installs for the current user (no administrator prompt), adds Start menu and desktop shortcuts, and installs
; Microsoft Edge WebView2 (the web engine the app uses) when the PC does not have it yet (Windows 10).

#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif

[Setup]
AppId={{6E0C3B7A-4E4B-4C55-9D7E-5EA1F1A0B3C2}
AppName=Taleem360
AppVersion={#AppVersion}
AppVerName=Taleem360 {#AppVersion}
AppPublisher=Taleem360
AppPublisherURL=https://taleem360-schools.vercel.app
DefaultDirName={localappdata}\Programs\Taleem360
DefaultGroupName=Taleem360
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
OutputDir=..\dist
OutputBaseFilename=Taleem360-windows-setup
SetupIconFile=runner\resources\app_icon.ico
UninstallDisplayIcon={app}\Taleem360.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "..\build\windows\x64\runner\Release\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: "taleem360_app.exe"
Source: "..\build\windows\x64\runner\Release\taleem360_app.exe"; DestDir: "{app}"; DestName: "Taleem360.exe"; Flags: ignoreversion
Source: "..\dist\MicrosoftEdgeWebview2Setup.exe"; DestDir: "{tmp}"; Flags: deleteafterinstall; Check: NeedsWebView2

[Icons]
Name: "{group}\Taleem360"; Filename: "{app}\Taleem360.exe"
Name: "{group}\Uninstall Taleem360"; Filename: "{uninstallexe}"
Name: "{userdesktop}\Taleem360"; Filename: "{app}\Taleem360.exe"; Tasks: desktopicon

[Run]
Filename: "{tmp}\MicrosoftEdgeWebview2Setup.exe"; Parameters: "/silent /install"; StatusMsg: "Installing Microsoft Edge WebView2…"; Check: NeedsWebView2; Flags: waituntilterminated
Filename: "{app}\Taleem360.exe"; Description: "{cm:LaunchProgram,Taleem360}"; Flags: nowait postinstall skipifsilent

[Code]
const
  WebView2Key = 'Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

function HasWebView2(Root: Integer; Key: String): Boolean;
var
  Version: String;
begin
  Result := RegQueryStringValue(Root, Key, 'pv', Version) and (Version <> '') and (Version <> '0.0.0.0');
end;

function NeedsWebView2: Boolean;
begin
  Result := not (HasWebView2(HKLM, 'SOFTWARE\WOW6432Node\' + WebView2Key) or
                 HasWebView2(HKLM, 'SOFTWARE\' + WebView2Key) or
                 HasWebView2(HKCU, 'Software\' + WebView2Key));
end;
