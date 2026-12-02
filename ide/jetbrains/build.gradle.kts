plugins {
    id("org.jetbrains.intellij.platform") version "2.20.1"
}

group = "com.jakubkorytko"
version = "0.0.2"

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
        bundledPlugin("com.intellij.css")
    }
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

// The plugin has no sources, so the toolchain only affects the empty jar.
java {
    toolchain { languageVersion = JavaLanguageVersion.of(21) }
}
