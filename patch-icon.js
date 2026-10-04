const fs = require('fs');
const resedit = require('resedit');
const path = require('path');

async function patchIcon() {
    try {
        console.log('Loading executable...');
        const exePath = path.join(__dirname, 'release', 'win-unpacked', 'Klondike Solitaire.exe');
        let data = fs.readFileSync(exePath);
        
        console.log('Parsing PE...');
        let exe = resedit.NtExecutable.from(data);
        let res = resedit.NtExecutableResource.from(exe);

        console.log('Loading icon...');
        const iconPath = path.join(__dirname, 'public', 'assets', 'icon.ico');
        let iconFile = resedit.Data.IconFile.from(fs.readFileSync(iconPath));

        console.log('Applying icon...');
        resedit.Resource.IconGroupEntry.replaceIconsForResource(
            res.entries,
            1,
            1033,
            iconFile.icons.map(item => item.data)
        );

        res.outputResource(exe);
        
        console.log('Saving executable...');
        let newExe = exe.generate();
        fs.writeFileSync(exePath, Buffer.from(newExe));
        console.log('Icon patched successfully!');
    } catch (e) {
        console.error('Error patching icon:', e);
    }
}

patchIcon();
