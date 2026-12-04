package com.jakubkorytko.pigletjs;

import com.intellij.codeInsight.navigation.actions.GotoDeclarationHandler;
import com.intellij.openapi.actionSystem.DataContext;
import com.intellij.openapi.editor.Editor;
import com.intellij.openapi.project.Project;
import com.intellij.openapi.vfs.VirtualFile;
import com.intellij.psi.PsiElement;
import com.intellij.psi.PsiFile;
import com.intellij.psi.PsiManager;
import com.intellij.psi.search.FilenameIndex;
import com.intellij.psi.search.GlobalSearchScope;
import com.intellij.psi.util.PsiTreeUtil;
import com.intellij.psi.xml.XmlTag;
import com.intellij.psi.xml.XmlToken;
import com.intellij.psi.xml.XmlTokenType;
import org.jetbrains.annotations.Nullable;

import java.util.ArrayList;
import java.util.List;

/** Ctrl+click on a component tag in a .pig.html file opens the component file of the project. */
public class PigletGotoDeclarationHandler implements GotoDeclarationHandler {
    private static final String SUFFIX = ".pig.html";

    @Override
    public PsiElement @Nullable [] getGotoDeclarationTargets(@Nullable PsiElement source, int offset, Editor editor) {
        if (!(source instanceof XmlToken) || ((XmlToken) source).getTokenType() != XmlTokenType.XML_NAME) return null;
        PsiFile current = source.getContainingFile();
        if (current == null || !current.getName().endsWith(SUFFIX)) return null;
        XmlTag tag = PsiTreeUtil.getParentOfType(source, XmlTag.class, false);
        if (tag == null || !source.getParent().equals(tag)) return null;

        String name = tag.getName();
        if (name.isEmpty() || !Character.isUpperCase(name.charAt(0))) return null;

        Project project = source.getProject();
        GlobalSearchScope scope = GlobalSearchScope.projectScope(project);
        List<VirtualFile> files = new ArrayList<>(FilenameIndex.getVirtualFilesByName(name + SUFFIX, scope));
        for (VirtualFile index : FilenameIndex.getVirtualFilesByName("index" + SUFFIX, scope)) {
            VirtualFile dir = index.getParent();
            if (dir != null && dir.getName().equals(name)) files.add(index);
        }

        PsiManager manager = PsiManager.getInstance(project);
        List<PsiElement> targets = new ArrayList<>();
        for (VirtualFile file : files) {
            if (file.getPath().contains("/node_modules/") || file.getPath().contains("/build/")) continue;
            PsiFile psi = manager.findFile(file);
            if (psi != null) targets.add(psi);
        }
        return targets.isEmpty() ? null : targets.toArray(PsiElement.EMPTY_ARRAY);
    }

    @Override
    public @Nullable String getActionText(DataContext context) {
        return null;
    }
}
