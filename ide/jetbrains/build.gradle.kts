plugins {
    id("org.jetbrains.intellij.platform") version "2.20.1"
}

group = "com.jakubkorytko"
version = "0.1.1"

repositories {
    mavenCentral()
    intellijPlatform { defaultRepositories() }
}

dependencies {
    intellijPlatform {
        // A local IDE (-PideDir=<path> or IDE_DIR) avoids a platform download and bundles the JavaScript, HTML and CSS modules.
        val ideDir = providers.gradleProperty("ideDir").orElse(providers.environmentVariable("IDE_DIR")).orNull
        if (ideDir != null) local(ideDir) else webstorm("2025.2")
        bundledPlugin("JavaScript")
        bundledPlugin("com.intellij.xml")
        bundledPlugin("com.intellij.css")
        testFramework(org.jetbrains.intellij.platform.gradle.TestFrameworkType.Platform)
    }
    testImplementation("junit:junit:4.13.2")
}

intellijPlatform {
    buildSearchableOptions = false
    pluginConfiguration {
        ideaVersion {
            sinceBuild = "252"
            untilBuild = provider { null }
        }
    }
}

// The bundled Web-Types are the framework ones, taken from the repository so they cannot fall behind.
tasks.processResources {
    from(layout.projectDirectory.file("../../builder/native-web-types.json")) {
        into("web-types")
        rename { "piglet.web-types.json" }
    }
}

// IDE 2026.x jars are Java 25 class files, so javac has to be 25 to read them. The plugin itself is compiled for Java 21.
java {
    toolchain { languageVersion = JavaLanguageVersion.of(25) }
}

tasks.compileJava {
    options.compilerArgs.addAll(listOf("-source", "21", "-target", "21", "-Xlint:-options"))
}

tasks.test {
    useJUnit()
}
