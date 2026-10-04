const fs = require('fs');
const path = require('path');
const resedit = require('resedit');

exports.default = async function(context) {
    console.log("Applying custom icon (afterPack workaround)...");
    
    const exePath = path.join(context.appOutDir, 'Klondike Solitaire.exe');
    if (!fs.existsSync(exePath)) {
        console.warn("Could not find executable to patch at", exePath);
        return;
    }

    try {
        let data = fs.readFileSync(exePath);
        let exe = resedit.NtExecutable.from(data);
        let res = resedit.NtExecutableResource.from(exe);

        const iconPath = path.join(context.packager.projectDir, 'public', 'assets', 'icon.ico');
        let iconFile = resedit.Data.IconFile.from(fs.readFileSync(iconPath));

        resedit.Resource.IconGroupEntry.replaceIconsForResource(
            res.entries,
            1,
            1033,
            iconFile.icons.map(item => item.data)
        );

        res.outputResource(exe);
        let newExe = exe.generate();
        fs.writeFileSync(exePath, Buffer.from(newExe));
        console.log('Icon patched successfully during build!');
    } catch (e) {
        console.error('Error patching icon during build:', e);
    }
};
