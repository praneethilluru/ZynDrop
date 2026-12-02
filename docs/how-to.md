# How-To

## Send directly from share menu on iOS
I created an iOS shortcut to send images, files, folder, URLs \
or text directly from the share-menu 
https://routinehub.co/shortcut/13990/

[//]: # (Todo: Add screenshots)

<br>

## Send directly from share menu on Android
The [Web Share Target API](https://developer.mozilla.org/en-US/docs/Web/Manifest/share_target) is implemented.

When the PWA is installed, it will register itself to the share-menu of the device automatically.

<br>

## Send directly via command-line interface
Send files or text with ZynDrop via command-line interface. \
This opens ZynDrop in the default browser where you can choose the receiver.

### Usage
```bash
zyndrop -h
```
```
Send files or text with ZynDrop via command-line interface.
Current domain: https://zyndrop-dev.onrender.com/

Usage:
Open ZynDrop:		zyndrop
Send files:		zyndrop file1/directory1 (file2/directory2 file3/directory3 ...)
Send text:		zyndrop -t "text"
Specify domain:		zyndrop -d "https://zyndrop.net/"
Show this help text:	zyndrop (-h|--help)

This zyndrop-cli version was released alongside v1.10.4
```

<br>

### Setup

#### Linux / Mac
1. Download the latest _zyndrop-cli.zip_ from the [releases page](https://github.com/praneethilluru/ZynDrop/releases)
   ```shell
   wget "https://github.com/praneethilluru/ZynDrop/releases/download/v1.11.3/zyndrop-cli.zip"
   ```
   or
   ```shell
   curl -LO "https://github.com/praneethilluru/ZynDrop/releases/download/v1.11.3/zyndrop-cli.zip"
   ```
2. Unzip the archive to a folder of your choice e.g. `/usr/share/zyndrop-cli/`
   ```shell
   sudo unzip zyndrop-cli.zip -d /usr/share/zyndrop-cli/
   ```
3. Copy the file _.zyndrop-cli-config.example_ to _.zyndrop-cli-config_
   ```shell
   sudo cp /usr/share/zyndrop-cli/.zyndrop-cli-config.example /usr/share/zyndrop-cli/.zyndrop-cli-config
   ```
4. Make the bash file _zyndrop_ executable
   ```shell
   sudo chmod +x /usr/share/zyndrop-cli/zyndrop
   ```
5. Add a symlink to /usr/local/bin/ to include _zyndrop_ to _PATH_
   ```shell
   sudo ln -s /usr/share/zyndrop-cli/zyndrop /usr/local/bin/zyndrop
   ```

<br>

#### Windows
1. Download the latest _zyndrop-cli.zip_ from the [releases page](https://github.com/praneethilluru/ZynDrop/releases)
2. Put file in a preferred folder e.g. `C:\Program Files\zyndrop-cli`
3. Inside this folder, copy the file _.zyndrop-cli-config.example_ to _.zyndrop-cli-config_
4. Search for and open `Edit environment variables for your account`
5. Click `Environment Variables…`
6. Under _System Variables_ select `Path` and click _Edit..._
7. Click _New_, insert the preferred folder (`C:\Program Files\zyndrop-cli`), click *OK* until all windows are closed
8. Reopen Command prompt window

**Requirements**

As Windows cannot execute bash scripts natively, you need to install [Git Bash](https://gitforwindows.org/).

Then, you can also use zyndrop-cli from the default Windows Command Prompt 
by using the shell file instead of the bash file which then itself executes 
_zyndrop-cli_ (the bash file) via the Git Bash.
```shell
zyndrop.sh -h
```

<br>

## Send multiple files and directories directly from context menu on Windows

### Registering to open files with ZynDrop
It is possible to send multiple files with ZynDrop via the context menu by adding zyndrop-cli to Windows `Send to` menu:
1. Download the latest _zyndrop-cli.zip_ from the [releases page](https://github.com/praneethilluru/ZynDrop/releases)
2. Unzip the archive to a folder of your choice e.g. `C:\Program Files\zyndrop-cli\`
3. Inside this folder, copy the file _.zyndrop-cli-config.example_ to _.zyndrop-cli-config_
4. Copy the shortcut _send with ZynDrop.lnk_
5. Hit Windows Key+R, type: `shell:sendto` and hit Enter.
6. Paste the copied shortcut into the directory
7. Open the properties window of the shortcut and edit the link field to point to _send-with-zyndrop.ps1_ located in the folder you used in step 2: \
   `"C:\Program Files\PowerShell\7\pwsh.exe" -File "C:\Program Files\zyndrop-cli\send-with-zyndrop.ps1"`
8. You are done! You can now send multiple files and directories directly via ZynDrop:

   _context menu_ > _Send to_ > _ZynDrop_

##### Requirements
As Windows cannot execute bash scripts natively, you need to install [Git Bash](https://gitforwindows.org/).

<br>

## Send multiple files and directories directly from context menu on Ubuntu using Nautilus

### Registering to open files with ZynDrop
It is possible to send multiple files with ZynDrop via the context menu by adding zyndrop-cli to Nautilus `Scripts` menu:
1. Register _zyndrop_ as executable via [guide above](#linux).
2. Copy the shell file _send-with-zyndrop_ to `~/.local/share/nautilus/scripts/` to include it in the context menu
   ```shell
   cp /usr/share/zyndrop-cli/send-with-zyndrop ~/.local/share/nautilus/scripts/
   ```
3. Make the shell file _send-with-zyndrop_ executable
   ```shell
   chmod +x ~/.local/share/nautilus/scripts/send-with-zyndrop
   ```
4. You are done! You can now send multiple files and directories directly via ZynDrop:

   _context menu_ > _Scripts_ > _send-with-zyndrop_

<br>

## File Handling API
The [File Handling API](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps-chromium/how-to/handle-files)
was implemented, but it was removed as default file associations were overwritten ([#17](https://github.com/praneethilluru/ZynDrop/issues/17),
[#116](https://github.com/praneethilluru/ZynDrop/issues/116) [#190](https://github.com/praneethilluru/ZynDrop/issues/190))
and it only worked with explicitly specified file types and couldn't handle directories at all.

[< Back](/README.md)
