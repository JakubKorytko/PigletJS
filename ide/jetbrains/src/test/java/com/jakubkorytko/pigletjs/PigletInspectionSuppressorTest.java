package com.jakubkorytko.pigletjs;

import com.intellij.codeInsight.daemon.impl.HighlightInfo;
import com.intellij.testFramework.fixtures.BasePlatformTestCase;
import com.intellij.codeInspection.LocalInspectionEP;
import com.intellij.codeInspection.LocalInspectionTool;

import java.util.List;

public class PigletInspectionSuppressorTest extends BasePlatformTestCase {
    private long emptyTagWarnings(String fileName) {
        for (LocalInspectionEP ep : LocalInspectionEP.LOCAL_INSPECTION.getExtensionList()) {
            if ("CheckEmptyScriptTag".equals(ep.shortName)) {
                myFixture.enableInspections((LocalInspectionTool) ep.instantiateTool());
            }
        }
        myFixture.configureByText(fileName, "<div><NavLink to=\"/\" /></div>");
        List<HighlightInfo> infos = myFixture.doHighlighting();
        return infos.stream().filter(i -> i.getDescription() != null && i.getDescription().contains("Empty tag")).count();
    }

    public void testPigHtmlHasNoEmptyTagWarning() {
        assertEquals(0, emptyTagWarnings("a.pig.html"));
    }

    public void testPlainHtmlStillWarns() {
        assertTrue(emptyTagWarnings("a.html") > 0);
    }
}
