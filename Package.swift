// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "Void",
    platforms: [.macOS(.v14)],
    products: [.executable(name: "Void", targets: ["VoidPlayer"])],
    targets: [
        .executableTarget(name: "VoidPlayer", resources: [.copy("ThemeArt")]),
        .testTarget(name: "VoidTests", dependencies: ["VoidPlayer"])
    ]
)
