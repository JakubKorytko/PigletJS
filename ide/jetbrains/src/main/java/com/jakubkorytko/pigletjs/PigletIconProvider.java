package com.jakubkorytko.pigletjs;

import com.intellij.ide.FileIconProvider;
import com.intellij.openapi.project.Project;
import com.intellij.openapi.util.IconLoader;
import com.intellij.openapi.vfs.VirtualFile;
import org.jetbrains.annotations.NotNull;
import org.jetbrains.annotations.Nullable;

import javax.swing.Icon;

public final class PigletIconProvider implements FileIconProvider {
    private static final Icon HTML = IconLoader.getIcon("/icons/pig.png", PigletIconProvider.class);
    private static final Icon CSS = IconLoader.getIcon("/icons/pig-blue.png", PigletIconProvider.class);
    private static final Icon JS = IconLoader.getIcon("/icons/pig-yellow.png", PigletIconProvider.class);

    @Override
    public @Nullable Icon getIcon(@NotNull VirtualFile file, int flags, @Nullable Project project) {
        String name = file.getName();
        if (name.endsWith(".pig.html")) return HTML;
        if (name.endsWith(".pig.css")) return CSS;
        if (name.endsWith(".pig.mjs")) return JS;
        return null;
    }
}
