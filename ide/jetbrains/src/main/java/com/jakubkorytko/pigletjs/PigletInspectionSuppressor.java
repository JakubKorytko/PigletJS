package com.jakubkorytko.pigletjs;

import com.intellij.codeInspection.InspectionSuppressor;
import com.intellij.codeInspection.SuppressQuickFix;
import com.intellij.psi.PsiElement;
import com.intellij.psi.PsiFile;
import org.jetbrains.annotations.NotNull;

/** Piglet components close their own tags, so the IDE must not call a self-closing tag in .pig.html empty. */
public class PigletInspectionSuppressor implements InspectionSuppressor {
    private static final String EMPTY_TAG_INSPECTION = "CheckEmptyScriptTag";

    @Override
    public boolean isSuppressedFor(@NotNull PsiElement element, @NotNull String toolId) {
        if (!EMPTY_TAG_INSPECTION.equals(toolId)) return false;
        PsiFile file = element.getContainingFile();
        return file != null && file.getName().endsWith(".pig.html");
    }

    @Override
    public SuppressQuickFix @NotNull [] getSuppressActions(PsiElement element, @NotNull String toolId) {
        return SuppressQuickFix.EMPTY_ARRAY;
    }
}
