import { A } from '@solidjs/router'
import './legal.css'
import { For, createResource, createSignal, onCleanup, onMount, type JSX } from 'solid-js'
import { AccountBar } from '../AccountBar'
import { Icon } from '../Icon'
import { fetchModels } from '../api'

function PlatformModel() {
  const [model] = createResource(async () => (await fetchModels().catch(() => []))[0]?.label)
  return <>{model() || '当前启用的平台试用模型或用户自行配置的模型'}</>
}

const contactEmail = '2744363348@qq.com'

function ContactEmail() {
  return <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
}

type LegalSection = { id: string; title: string; summary: string; body: () => JSX.Element }

function LegalPage(props: { title: string; sections: LegalSection[]; children: JSX.Element }) {
  let article!: HTMLElement
  const [active, setActive] = createSignal(props.sections[0].id)

  onMount(() => {
    const headings = Array.from(article.querySelectorAll('h2'))
    function updateContents() {
      const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1
      let current = headings[0]
      for (const heading of headings) {
        if (!atEnd && heading.getBoundingClientRect().top > 80) break
        current = heading
      }
      setActive(current.id)
    }

    headings.find((heading) => heading.id === window.location.hash.slice(1))?.scrollIntoView()
    updateContents()
    window.addEventListener('scroll', updateContents, { passive: true })
    window.addEventListener('resize', updateContents)
    onCleanup(() => {
      window.removeEventListener('scroll', updateContents)
      window.removeEventListener('resize', updateContents)
    })
  })

  return (
    <div class="subpage legal-shell">
      <AccountBar />
      <main id="main-content" class="page legal-page">
        <header class="legal-head">
          <nav class="legal-tabs" aria-label="法律文件">
            <A href="/privacy" end>隐私政策</A>
            <A href="/terms" end>用户协议</A>
          </nav>
          <h1>{props.title}</h1>
          <div class="legal-intro">{props.children}</div>
          <p class="legal-date">更新日期为 <time datetime="2026-12-12">2026 年 12 月 12 日</time>。</p>
        </header>
        <div class="legal-layout">
          <nav class="legal-contents" aria-label="本页目录">
            <p aria-hidden="true">本页目录</p>
            <ul>
              <For each={props.sections}>{(section) => (
                <li>
                  <a href={`#${section.id}`} aria-current={active() === section.id ? 'location' : undefined}
                    onClick={(event) => {
                      if (event.button === 0 && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey) {
                        document.getElementById(section.id)?.focus({ preventScroll: true })
                      }
                    }}>
                    {section.title}
                  </a>
                </li>
              )}</For>
            </ul>
          </nav>
          <article ref={article} class="legal-text">
            <For each={props.sections}>{(section) => (
              <section class="legal-section" aria-labelledby={section.id}>
                <h2 id={section.id} tabIndex={-1}>{section.title}</h2>
                <div class="legal-summary">
                  <span class="legal-summary-icon"><Icon name="info" /></span>
                  <div><strong>简要说明</strong><p>{section.summary}</p></div>
                </div>
                {section.body()}
              </section>
            )}</For>
            <footer class="legal-contact"><p>联系平台</p><ContactEmail /></footer>
          </article>
        </div>
      </main>
    </div>
  )
}

const termsSections: LegalSection[] = [
  {
    id: 'terms-account',
    title: '使用资格与账户',
    summary: '使用年龄、监护人同意与账户凭据保管。',
    body: () => (
      <p>本平台当前仅向年满 14 周岁的用户开放。年满 14 周岁但未满 18 周岁的用户，请在监护人指导并同意后使用。注册请使用你有权使用且能够接收验证码的邮箱，妥善保管密码、验证码和个人模型 API Key。发现账户异常时，请及时更改密码并联系我们。</p>
    ),
  },
  {
    id: 'terms-submissions',
    title: '提交内容与使用规则',
    summary: '提交内容的权利、处理范围和使用规则。',
    body: () => (
      <>
        <p>你保留对所提交内容依法享有的权利。为响应你的请求，平台会在完成模型调用、作图以及你使用的保存和同步功能所需范围内处理这些内容。请只提交你有权使用的材料，避免输入身份证件号码、他人的联系方式、学生档案、保密资料等与数学任务无关的信息。</p>
        <p>请勿利用平台从事违法活动、侵害他人权利、冒用他人凭据，或干扰服务、规避请求限制。对危及账户或服务安全的行为，平台可限制相关功能，并在适当时提供联系与申诉渠道。</p>
      </>
    ),
  },
  {
    id: 'terms-ai',
    title: '核对 AI 结果',
    summary: '核对 AI 结果中的命令、画板对象和计算条件。',
    body: () => (
      <p><strong>模型可能给出错误的公式、数值、单位或命令，解释也可能与实际画板不一致。</strong> 使用结果前，请核对命令执行状态、画板对象、坐标和计算条件。请勿将输出作为考试评分、工程设计或其他重要决定的唯一依据。使用个人供应商时，请同时遵守该供应商的条款，调用可能消耗你的供应商额度或产生费用。</p>
    ),
  },
  {
    id: 'terms-changes',
    title: '保存、删除与服务变更',
    summary: '会话导出与删除、服务中断及变更通知。',
    body: () => (
      <p>登录后可以在工作台管理单个会话，也可以在<A href="/settings/data">数据管理</A>中导出全部云端会话或删除账号。对长期需要的图形和记录，请及时导出。平台可能因维护、画板资源或模型供应商故障暂时中断。若服务或协议发生重要变更，我们会通过站内显著方式告知；依法需要重新征得同意时，会另行征求你的同意。</p>
    ),
  },
  {
    id: 'terms-contact',
    title: '联系与争议',
    summary: '邮件咨询、申诉及争议解决方式。',
    body: () => (
      <p>有问题或需要申诉时，请发送邮件至 <ContactEmail />。本协议适用中华人民共和国法律。争议可先协商解决，协商不成时可依法向有管辖权的人民法院提起诉讼。</p>
    ),
  },
]

export function Terms() {
  return (
    <LegalPage title="用户协议" sections={termsSections}>
      <p>AI GeoGebra由严明华个人运营。本协议适用于访客和注册用户。平台提供平面几何、空间几何、概率分布、科学计算、函数绘图与符号计算工具，以及通过自然语言驱动的 AI 作图和计算。有关个人信息的处理方式，请阅读<A href="/privacy">隐私政策</A>。</p>
    </LegalPage>
  )
}

const privacySections: LegalSection[] = [
  {
    id: 'privacy-information',
    title: '我们处理哪些信息',
    summary: '账户、会话与画板、用量、访问日志和个人供应商信息。',
    body: () => (
      <ul>
        <li><strong>账户信息。</strong> 昵称和邮箱用于建立及管理账号，密码以哈希形式保存。注册、重置密码和修改邮箱时，QQ 邮箱处理收件邮箱及验证码邮件内容以完成投递。应用数据库保存验证码的校验哈希，验证码有效期为 10 分钟。</li>
        <li><strong>会话与画板。</strong> 登录后的云端会话可包含名称、数学模块、对话、输入草稿、作图命令与结果、画板内容和科学计算的角度单位，用于跨设备恢复和继续编辑。开启公开分享后，任何持有链接的人均可查看会话标题、对话、图形和后续更新。可在工作区重置或关闭链接。</li>
        <li><strong>用量记录。</strong> 已登录用户的模型调用可产生账号关联的用量记录，包括请求时间、模型、是否经网关和供应商返回的 token 数，用于展示用量和维护服务。</li>
        <li><strong>访问日志。</strong> 站点访问日志可包含 IP 地址、请求时间、请求路径、响应状态和浏览器标识，用于排查故障和维护服务安全。访问日志保留 8 周（约 56 天）。</li>
        <li><strong>个人供应商。</strong> 你可选择保存供应商名称、接口地址、协议、模型列表和 API Key。Key 在服务端加密保存，供连接测试及模型调用使用，已保存的明文 Key 不会返回给浏览器。</li>
      </ul>
    ),
  },
  {
    id: 'privacy-services',
    title: '发送问题和使用第三方服务',
    summary: '平台模型、个人模型和 GeoGebra 涉及的信息处理。',
    body: () => (
      <ul>
        <li><strong>平台模型。</strong> 点击发送后，平台会把本轮问题、所附题目图片、用于续答的会话消息、相关画板对象及工具执行结果转发给模型服务，以生成回复和作图命令。当前默认使用 <PlatformModel />。</li>
        <li><strong>个人模型。</strong> 选择个人供应商后，上述请求上下文会发送到你配置的接口，Key 用于向该接口鉴权。平台当前未安排默认模型请求及云端会话在境外处理。你自选的供应商可能在境外运行，使用前请核对其处理地点、保留规则和隐私政策。</li>
        <li><strong>GeoGebra 画板。</strong> 作图命令在浏览器中执行。打开工作区时，浏览器向 GeoGebra 请求画板脚本和配套资源，资源服务可能收到 IP 地址和浏览器请求信息。详情见 <a href="https://www.geogebra.org/privacy">GeoGebra 隐私政策</a>。</li>
      </ul>
    ),
  },
  {
    id: 'privacy-retention',
    title: '本机存储、保存与删除',
    summary: '本机和云端的保存范围、账号删除和备份期限。',
    body: () => (
      <>
        <p>浏览器存储用于保持登录、访客会话、暂未同步的草稿及界面偏好。访客会话留在当前浏览器，登录不会自动上传已有访客会话。访客发送 AI 问题时，同样会触发上述模型调用。</p>
        <p>云端账户、会话、个人供应商配置和用量记录在账号存续期间按功能所需保存。你可以删除单条会话或移除个人供应商。删除账号会从线上数据库移除关联的会话、用量和个人供应商配置。备份保留 180 天，删除前的信息可能保留至相应备份到期。法律要求继续保存时，按法定期限处理。</p>
      </>
    ),
  },
  {
    id: 'privacy-rights',
    title: '管理你的信息',
    summary: '管理个人资料、导出或删除数据，以及提出个人信息权利请求。',
    body: () => (
      <p>你可以在<A href="/settings/security">账户安全</A>查看或修改昵称和邮箱，在<A href="/settings/data">数据管理</A>导出会话、清除本机缓存或删除账号。删除账号后，如需清理共用设备上的本机副本，也可在浏览器设置中清除本站数据。发送至 <ContactEmail /> 的请求可用于查阅、复制、更正、补充、删除个人信息、撤回同意或咨询数据处理规则。处理请求时，可能需要核实身份。</p>
    ),
  },
  {
    id: 'privacy-minors',
    title: '未成年人及政策更新',
    summary: '未成年人使用条件、监护人联系渠道及政策更新通知。',
    body: () => (
      <p>平台当前仅向年满 14 周岁的用户开放。监护人如发现不满 14 周岁的儿童提交了个人信息，可联系 <ContactEmail /> 申请处理。政策发生重要变更时，我们会通过站内显著方式告知；依法需要重新征得同意时，会另行征求同意。</p>
    ),
  },
]

export function Privacy() {
  return (
    <LegalPage title="隐私政策" sections={privacySections}>
      <p>AI GeoGebra的个人信息处理者为严明华。隐私问题、个人信息权利请求和投诉可发至 <ContactEmail />。本政策适用于你访问网站、使用访客工作区、注册账号或配置个人模型时的数据处理。</p>
    </LegalPage>
  )
}
