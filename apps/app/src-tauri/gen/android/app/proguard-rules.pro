# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile
# Credential Manager finds its Google Play services provider by reflection (GoogleSignInPlugin.kt); R8 would strip it.
# https://developer.android.com/identity/sign-in/credential-manager#proguard
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** {
  *;
}
# Sign-in failures are logged and shown by their exception's class name (GoogleSignInPlugin.kt): keep those names, so a
# release build says GetCredentialCancellationException instead of a shrunk one like "cn".
-keepnames class androidx.credentials.exceptions.** extends java.lang.Throwable
-keepnames class com.google.android.libraries.identity.googleid.** extends java.lang.Throwable
