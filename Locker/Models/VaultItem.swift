import Foundation
import SwiftUI

enum VaultCategory: String, Codable, CaseIterable, Identifiable {
    case email = "邮箱"
    case account = "常用账号"
    case work = "工作"
    case finance = "金融"
    case other = "其他"

    var id: String { rawValue }

    var icon: String {
        switch self {
        case .email: return "envelope.fill"
        case .account: return "person.crop.circle.fill"
        case .work: return "briefcase.fill"
        case .finance: return "creditcard.fill"
        case .other: return "square.grid.2x2.fill"
        }
    }

    var tint: Color {
        switch self {
        case .email: return .blue
        case .account: return .indigo
        case .work: return .orange
        case .finance: return .emerald
        case .other: return .secondary
        }
    }
}

private extension Color {
    static let emerald = Color(red: 0.06, green: 0.72, blue: 0.50)
}

struct VaultItem: Identifiable, Codable, Equatable {
    var id: UUID = UUID()
    var title: String
    var category: VaultCategory
    var username: String
    var password: String
    var secondaryContact: String = ""
    var url: String = ""
    var notes: String = ""
    var isPinned: Bool = false
    var createdAt: Date = Date()
    var updatedAt: Date = Date()

    var initials: String {
        let trimmed = title.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let first = trimmed.first else { return "?" }
        return String(first).uppercased()
    }

    var resolvedBadge: PlatformBadge {
        PlatformBadge.resolve(
            title: title,
            url: url,
            username: username,
            secondaryContact: secondaryContact
        )
    }
}

enum PlatformBadge: String {
    case google, apple, outlook, qqmail, foxmail, netease, proton, yahoo
    case sina, aliyun, mail139, mail189, sohu, feishu, dingtalk, fastmail, zoho
    case github, notion, figma, alipay, wechat, netflix, openai, claude, x, bilibili, xiaohongshu
    case fallback

    private static let multiPartTLDs: Set<String> = [
        "com.cn", "net.cn", "org.cn", "gov.cn", "edu.cn",
        "co.uk", "org.uk", "ac.uk", "co.jp", "ne.jp", "or.jp",
        "com.hk", "com.tw", "com.au", "com.sg", "co.kr",
    ]

    private static let domainMap: [String: PlatformBadge] = [
        // International email providers
        "gmail.com": .google, "googlemail.com": .google, "google.com": .google, "youtube.com": .google,
        "icloud.com": .apple, "me.com": .apple, "mac.com": .apple, "apple.com": .apple,
        "outlook.com": .outlook, "outlook.cn": .outlook, "hotmail.com": .outlook,
        "live.com": .outlook, "live.cn": .outlook, "msn.com": .outlook, "microsoft.com": .outlook,
        "proton.me": .proton, "protonmail.com": .proton, "pm.me": .proton, "proton.ch": .proton,
        "yahoo.com": .yahoo, "yahoo.co.jp": .yahoo, "ymail.com": .yahoo, "rocketmail.com": .yahoo,
        "fastmail.com": .fastmail, "fastmail.fm": .fastmail,
        "zoho.com": .zoho, "zohomail.com": .zoho, "zoho.com.cn": .zoho,

        // China email providers
        "qq.com": .qqmail, "vip.qq.com": .qqmail,
        "foxmail.com": .foxmail,
        "163.com": .netease, "vip.163.com": .netease, "126.com": .netease, "vip.126.com": .netease,
        "yeah.net": .netease, "188.com": .netease, "netease.com": .netease,
        "sina.com": .sina, "sina.cn": .sina, "vip.sina.com": .sina,
        "aliyun.com": .aliyun, "alibaba-inc.com": .aliyun,
        "139.com": .mail139,
        "189.cn": .mail189,
        "sohu.com": .sohu, "vip.sohu.com": .sohu,
        "feishu.cn": .feishu, "larksuite.com": .feishu, "bytedance.com": .feishu,
        "dingtalk.com": .dingtalk,

        // Common products & services
        "github.com": .github,
        "notion.so": .notion, "notion.site": .notion,
        "figma.com": .figma,
        "alipay.com": .alipay,
        "wechat.com": .wechat, "weixin.qq.com": .wechat,
        "netflix.com": .netflix,
        "openai.com": .openai, "chatgpt.com": .openai,
        "claude.ai": .claude, "anthropic.com": .claude,
        "x.com": .x, "twitter.com": .x,
        "bilibili.com": .bilibili,
        "xiaohongshu.com": .xiaohongshu,
    ]

    private static let titleRules: [(PlatformBadge, [String])] = [
        (.google, ["gmail", "google", "谷歌"]),
        (.apple, ["icloud", "apple", "苹果"]),
        (.outlook, ["outlook", "hotmail", "microsoft", "微软"]),
        (.qqmail, ["qq邮箱", "qq mail", "qqmail"]),
        (.foxmail, ["foxmail"]),
        (.netease, ["163", "126", "网易", "netease", "yeah"]),
        (.proton, ["proton"]),
        (.yahoo, ["yahoo", "雅虎"]),
        (.sina, ["sina", "新浪"]),
        (.aliyun, ["aliyun", "阿里云", "阿里邮箱"]),
        (.mail139, ["139"]),
        (.mail189, ["189"]),
        (.sohu, ["sohu", "搜狐"]),
        (.feishu, ["feishu", "飞书", "lark"]),
        (.dingtalk, ["dingtalk", "钉钉"]),
        (.fastmail, ["fastmail"]),
        (.zoho, ["zoho"]),
        (.github, ["github"]),
        (.notion, ["notion"]),
        (.figma, ["figma"]),
        (.alipay, ["支付宝", "alipay"]),
        (.wechat, ["微信", "wechat"]),
        (.netflix, ["netflix", "奈飞"]),
        (.openai, ["openai", "chatgpt"]),
        (.claude, ["claude", "anthropic"]),
        (.bilibili, ["bilibili", "b站", "哔哩"]),
        (.xiaohongshu, ["小红书", "xiaohongshu"]),
    ]

    static func resolve(title: String, url: String, username: String, secondaryContact: String) -> PlatformBadge {
        if let byTitle = resolveFromTitle(title) { return byTitle }
        if let host = extractHostname(url), let byURL = resolveFromDomain(host) { return byURL }
        let emailDomain = extractEmailDomain(username) ?? extractEmailDomain(secondaryContact)
        if let domain = emailDomain, let byEmail = resolveFromDomain(domain) { return byEmail }
        return .fallback
    }

    private static func resolveFromTitle(_ title: String) -> PlatformBadge? {
        let normalized = title.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !normalized.isEmpty else { return nil }
        let firstToken = normalized.split(whereSeparator: { $0.isWhitespace || $0 == "/" || $0 == "-" || $0 == "_" }).first.map(String.init) ?? ""
        if firstToken == "x" || firstToken == "twitter" || firstToken == "推特" {
            return .x
        }
        for (badge, keywords) in titleRules {
            for kw in keywords where firstToken == kw || normalized.contains(kw) {
                return badge
            }
        }
        return nil
    }

    private static func resolveFromDomain(_ rawDomain: String) -> PlatformBadge? {
        var clean = rawDomain.lowercased()
        if clean.hasPrefix("www.") { clean.removeFirst(4) }
        if let exact = domainMap[clean] { return exact }
        let root = rootDomain(clean)
        return domainMap[root]
    }

    private static func rootDomain(_ host: String) -> String {
        let parts = host.split(separator: ".").map(String.init)
        guard parts.count > 2 else { return host }
        let lastTwo = parts.suffix(2).joined(separator: ".")
        if multiPartTLDs.contains(lastTwo), parts.count >= 3 {
            return parts.suffix(3).joined(separator: ".")
        }
        return lastTwo
    }

    private static func extractHostname(_ raw: String) -> String? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        let withScheme = trimmed.contains("://") ? trimmed : "https://\(trimmed)"
        return URL(string: withScheme)?.host?.lowercased()
    }

    private static func extractEmailDomain(_ text: String) -> String? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard let atIdx = trimmed.lastIndex(of: "@") else { return nil }
        let afterAt = trimmed[trimmed.index(after: atIdx)...]
            .trimmingCharacters(in: CharacterSet(charactersIn: "> ,;"))
        guard afterAt.contains("."), !afterAt.contains(" ") else { return nil }
        return afterAt
    }
}
