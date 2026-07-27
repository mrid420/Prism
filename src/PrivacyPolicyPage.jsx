import { useEffect } from "react"

const HOME_HREF = "/"

export default function PrivacyPolicyPage() {
  useEffect(() => {
    document.title = "Privacy Policy | Prism"
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="privacy-policy-page">
      <header className="privacy-policy-chrome">
        <a className="privacy-policy-back" href={HOME_HREF}>
          ← Back to Prism
        </a>
      </header>

      <main className="privacy-policy-doc" data-custom-class="body">
        <h1 data-custom-class="title">PRIVACY POLICY</h1>
        <p className="privacy-policy-updated" data-custom-class="subtitle">
          Last updated July 27, 2026
        </p>

        <p data-custom-class="body_text">
          This Privacy Notice for <strong>Prism</strong> (&apos;<strong>we</strong>&apos;,
          &apos;<strong>us</strong>&apos;, or &apos;<strong>our</strong>&apos;), describes how and why we
          might access, collect, store, use, and/or share (&apos;<strong>process</strong>&apos;) your
          personal information when you use our services (&apos;<strong>Services</strong>&apos;),
          including when you:
        </p>
        <ul>
          <li data-custom-class="body_text">
            Visit our website at{" "}
            <a data-custom-class="link" href="https://goprism.io">
              goprism.io
            </a>{" "}
            or any website of ours that links to this Privacy Notice
          </li>
          <li data-custom-class="body_text">
            Use Prism. Prism turns AI conversations into clean, organised notes. Paste a chat or
            share link from Claude, ChatGPT, Gemini, and more. No more infinite scrolling.
          </li>
          <li data-custom-class="body_text">
            Engage with us in other related ways, including any marketing or events
          </li>
        </ul>
        <p data-custom-class="body_text">
          <strong>Questions or concerns?</strong> Reading this Privacy Notice will help you understand
          your privacy rights and choices. We are responsible for making decisions about how your
          personal information is processed. If you do not agree with our policies and practices,
          please do not use our Services. If you still have any questions or concerns, please contact
          us at{" "}
          <a data-custom-class="link" href="mailto:hello@goprism.io">
            hello@goprism.io
          </a>
          .
        </p>

        <h2 id="summary" data-custom-class="heading_1">
          SUMMARY OF KEY POINTS
        </h2>
        <p data-custom-class="body_text">
          <em>
            This summary provides key points from our Privacy Notice, but you can find out more
            details about any of these topics by using our{" "}
            <a data-custom-class="link" href="#toc">
              table of contents
            </a>{" "}
            below to find the section you are looking for.
          </em>
        </p>
        <p data-custom-class="body_text">
          <strong>What personal information do we process?</strong> When you visit, use, or navigate
          our Services, we may process personal information depending on how you interact with us and
          the Services, the choices you make, and the products and features you use. Learn more about{" "}
          <a data-custom-class="link" href="#personalinfo">
            personal information you disclose to us
          </a>
          .
        </p>
        <p data-custom-class="body_text">
          <strong>Do we process any sensitive personal information?</strong> We do not process
          sensitive personal information.
        </p>
        <p data-custom-class="body_text">
          <strong>Do we collect any information from third parties?</strong> We do not collect any
          information from third parties.
        </p>
        <p data-custom-class="body_text">
          <strong>How do we process your information?</strong> We process your information to
          provide, improve, and administer our Services, communicate with you, for security and fraud
          prevention, and to comply with law. We may also process your information for other purposes
          with your consent. Learn more about{" "}
          <a data-custom-class="link" href="#infouse">
            how we process your information
          </a>
          .
        </p>
        <p data-custom-class="body_text">
          <strong>In what situations and with which parties do we share personal information?</strong>{" "}
          We may share information in specific situations and with specific third parties. Learn more
          about{" "}
          <a data-custom-class="link" href="#whoshare">
            when and with whom we share your personal information
          </a>
          .
        </p>
        <p data-custom-class="body_text">
          <strong>How do we keep your information safe?</strong> We have adequate organisational and
          technical processes and procedures in place to protect your personal information. However,
          no electronic transmission over the internet or information storage technology can be
          guaranteed to be 100% secure. Learn more about{" "}
          <a data-custom-class="link" href="#infosafe">
            how we keep your information safe
          </a>
          .
        </p>
        <p data-custom-class="body_text">
          <strong>What are your rights?</strong> Depending on where you are located geographically,
          the applicable privacy law may mean you have certain rights regarding your personal
          information. Learn more about{" "}
          <a data-custom-class="link" href="#privacyrights">
            your privacy rights
          </a>
          .
        </p>
        <p data-custom-class="body_text">
          <strong>How do you exercise your rights?</strong> The easiest way to exercise your rights
          is by submitting a{" "}
          <a
            data-custom-class="link"
            href="https://app.termly.io/dsar/c5aa43ec-bc1f-4b13-91ff-8d15f822b1f3"
            rel="noopener noreferrer"
            target="_blank"
          >
            data subject access request
          </a>
          , or by contacting us. We will consider and act upon any request in accordance with
          applicable data protection laws.
        </p>

        <h2 id="toc" data-custom-class="heading_1">
          TABLE OF CONTENTS
        </h2>
        <ol className="privacy-policy-toc">
          <li>
            <a data-custom-class="link" href="#infocollect">
              WHAT INFORMATION DO WE COLLECT?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#infouse">
              HOW DO WE PROCESS YOUR INFORMATION?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#legalbases">
              WHAT LEGAL BASES DO WE RELY ON TO PROCESS YOUR PERSONAL INFORMATION?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#whoshare">
              WHEN AND WITH WHOM DO WE SHARE YOUR PERSONAL INFORMATION?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#cookies">
              DO WE USE COOKIES AND OTHER TRACKING TECHNOLOGIES?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#ai">
              DO WE OFFER ARTIFICIAL INTELLIGENCE-BASED PRODUCTS?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#sociallogins">
              HOW DO WE HANDLE YOUR SOCIAL LOGINS?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#inforetain">
              HOW LONG DO WE KEEP YOUR INFORMATION?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#infosafe">
              HOW DO WE KEEP YOUR INFORMATION SAFE?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#infominors">
              DO WE COLLECT INFORMATION FROM MINORS?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#privacyrights">
              WHAT ARE YOUR PRIVACY RIGHTS?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#DNT">
              CONTROLS FOR DO-NOT-TRACK FEATURES
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#uslaws">
              DO UNITED STATES RESIDENTS HAVE SPECIFIC PRIVACY RIGHTS?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#clausea">
              AI PROCESSING
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#policyupdates">
              DO WE MAKE UPDATES TO THIS NOTICE?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#contact">
              HOW CAN YOU CONTACT US ABOUT THIS NOTICE?
            </a>
          </li>
          <li>
            <a data-custom-class="link" href="#request">
              HOW CAN YOU REVIEW, UPDATE, OR DELETE THE DATA WE COLLECT FROM YOU?
            </a>
          </li>
        </ol>

        <h2 id="infocollect" data-custom-class="heading_1">
          1. WHAT INFORMATION DO WE COLLECT?
        </h2>
        <h3 id="personalinfo" data-custom-class="heading_2">
          Personal information you disclose to us
        </h3>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>We collect personal information that you provide to us.</em>
        </p>
        <p data-custom-class="body_text">
          We collect personal information that you voluntarily provide to us when you register on the
          Services, express an interest in obtaining information about us or our products and
          Services, when you participate in activities on the Services, or otherwise when you contact
          us.
        </p>
        <p data-custom-class="body_text">
          <strong>Personal Information Provided by You.</strong> The personal information that we
          collect depends on the context of your interactions with us and the Services, the choices
          you make, and the products and features you use. The personal information we collect may
          include the following:
        </p>
        <ul>
          <li data-custom-class="body_text">names</li>
          <li data-custom-class="body_text">email addresses</li>
          <li data-custom-class="body_text">passwords</li>
        </ul>
        <p data-custom-class="body_text">
          <strong>Sensitive Information.</strong> We do not process sensitive information.
        </p>
        <p data-custom-class="body_text">
          <strong>Social Media Login Data.</strong> We may provide you with the option to register
          with us using your existing social media account details. If you choose to register in this
          way, we will collect certain profile information about you from the social media provider,
          as described in{" "}
          <a data-custom-class="link" href="#sociallogins">
            HOW DO WE HANDLE YOUR SOCIAL LOGINS?
          </a>
        </p>
        <p data-custom-class="body_text">
          All personal information that you provide to us must be true, complete, and accurate, and
          you must notify us of any changes to such personal information.
        </p>
        <h3 data-custom-class="heading_2">Google API</h3>
        <p data-custom-class="body_text">
          Our use of information received from Google APIs will adhere to{" "}
          <a
            data-custom-class="link"
            href="https://developers.google.com/terms/api-services-user-data-policy"
            rel="noopener noreferrer"
            target="_blank"
          >
            Google API Services User Data Policy
          </a>
          , including the{" "}
          <a
            data-custom-class="link"
            href="https://developers.google.com/terms/api-services-user-data-policy#limited-use"
            rel="noopener noreferrer"
            target="_blank"
          >
            Limited Use requirements
          </a>
          .
        </p>

        <h2 id="infouse" data-custom-class="heading_1">
          2. HOW DO WE PROCESS YOUR INFORMATION?
        </h2>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>
            We process your information to provide, improve, and administer our Services, communicate
            with you, for security and fraud prevention, and to comply with law. We process the
            personal information for the following purposes listed below. We may also process your
            information for other purposes only with your prior explicit consent.
          </em>
        </p>
        <p data-custom-class="body_text">
          <strong>
            We process your personal information for a variety of reasons, depending on how you
            interact with our Services, including:
          </strong>
        </p>
        <ul>
          <li data-custom-class="body_text">
            <strong>To facilitate account creation and authentication and otherwise manage user accounts.</strong>{" "}
            We may process your information so you can create and log in to your account, as well as
            keep your account in working order.
          </li>
          <li data-custom-class="body_text">
            <strong>To deliver and facilitate delivery of services to the user.</strong> We may
            process your information to provide you with the requested service.
          </li>
          <li data-custom-class="body_text">
            <strong>To respond to user inquiries/offer support to users.</strong> We may process your
            information to respond to your inquiries and solve any potential issues you might have
            with the requested service.
          </li>
          <li data-custom-class="body_text">
            <strong>To send administrative information to you.</strong> We may process your
            information to send you details about our products and services, changes to our terms and
            policies, and other similar information.
          </li>
          <li data-custom-class="body_text">
            <strong>To request feedback.</strong> We may process your information when necessary to
            request feedback and to contact you about your use of our Services.
          </li>
          <li data-custom-class="body_text">
            <strong>To protect our Services.</strong> We may process your information as part of our
            efforts to keep our Services safe and secure, including fraud monitoring and prevention.
          </li>
          <li data-custom-class="body_text">
            <strong>To identify usage trends.</strong> We may process information about how you use
            our Services to better understand how they are being used so we can improve them.
          </li>
          <li data-custom-class="body_text">
            <strong>To save or protect an individual&apos;s vital interest.</strong> We may process
            your information when necessary to save or protect an individual&apos;s vital interest,
            such as to prevent harm.
          </li>
          <li data-custom-class="body_text">
            <strong>Account Authentication.</strong> To create, authenticate, and manage user
            accounts and provide access to the Service. (Retention period: For as long as the account
            remains active.)
          </li>
          <li data-custom-class="body_text">
            <strong>AI Chat Processing.</strong> To process imported chats, generate notes,
            clusters, and other AI-powered features requested by the user. (Retention period: Until
            deleted by the user or account deletion.)
          </li>
          <li data-custom-class="body_text">
            <strong>Usage Limits &amp; Security.</strong> To enforce free-tier limits, prevent abuse,
            detect fraud, and maintain the security of the Service. (Retention period: For as long as
            reasonably necessary for security purposes.)
          </li>
          <li data-custom-class="body_text">
            <strong>Customer Support.</strong> To respond to user inquiries, feedback, and support
            requests. (Retention period: Until the support request is resolved, unless required
            longer by law.)
          </li>
          <li data-custom-class="body_text">
            <strong>Service Analytics.</strong> To analyze usage, improve performance, diagnose
            issues, and enhance the Service. (Retention period: As long as necessary for analytics
            purposes or until anonymized.)
          </li>
          <li data-custom-class="body_text">
            <strong>Administrative Communications.</strong> To send important account, security, and
            service-related notifications. (Retention period: While the user has an active account.)
          </li>
          <li data-custom-class="body_text">
            <strong>Service Improvement.</strong> We analyze how users interact with Prism to improve
            features, fix issues, optimize performance, and enhance the overall user experience.
            (Retention period: As long as reasonably necessary for analytics purposes or until
            anonymized.)
          </li>
          <li data-custom-class="body_text">
            <strong>Security and Abuse Prevention.</strong> We use information to detect fraudulent
            or abusive activity, enforce usage limits, troubleshoot issues, and protect the security
            and integrity of Prism. (Retention period: As long as reasonably necessary for security
            and fraud prevention.)
          </li>
        </ul>

        <h2 id="legalbases" data-custom-class="heading_1">
          3. WHAT LEGAL BASES DO WE RELY ON TO PROCESS YOUR INFORMATION?
        </h2>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>
            We only process your personal information when we believe it is necessary and we have a
            valid legal reason (i.e. legal basis) to do so under applicable law, like with your
            consent, to comply with laws, to provide you with services to enter into or fulfil our
            contractual obligations, to protect your rights, or to fulfil our legitimate business
            interests.
          </em>
        </p>
        <p data-custom-class="body_text">
          <strong>
            <u>
              <em>If you are located in the EU or UK, this section applies to you.</em>
            </u>
          </strong>
        </p>
        <p data-custom-class="body_text">
          The General Data Protection Regulation (GDPR) and UK GDPR require us to explain the valid
          legal bases we rely on in order to process your personal information. As such, we may rely
          on the following legal bases to process your personal information:
        </p>
        <ul>
          <li data-custom-class="body_text">
            <strong>Consent.</strong> We may process your information if you have given us permission
            (i.e. consent) to use your personal information for a specific purpose. You can withdraw
            your consent at any time. Learn more about{" "}
            <a data-custom-class="link" href="#withdrawconsent">
              withdrawing your consent
            </a>
            .
          </li>
          <li data-custom-class="body_text">
            <strong>Performance of a Contract.</strong> We may process your personal information when
            we believe it is necessary to fulfil our contractual obligations to you, including
            providing our Services or at your request prior to entering into a contract with you.
          </li>
          <li data-custom-class="body_text">
            <strong>Legitimate Interests.</strong> We may process your information when we believe it
            is reasonably necessary to achieve our legitimate business interests and those interests
            do not outweigh your interests and fundamental rights and freedoms. For example, we may
            process your personal information in order to:
            <ul>
              <li>Analyse how our Services are used so we can improve them to engage and retain users</li>
              <li>Diagnose problems and/or prevent fraudulent activities</li>
              <li>Understand how our users use our products and services so we can improve user experience</li>
              <li>Improve and maintain the quality, usability, and reliability of the Service.</li>
              <li>Protect the Service, prevent misuse, and ensure a safe experience for all users.</li>
            </ul>
          </li>
          <li data-custom-class="body_text">
            <strong>Legal Obligations.</strong> We may process your information where we believe it
            is necessary for compliance with our legal obligations, such as to cooperate with a law
            enforcement body or regulatory agency, exercise or defend our legal rights, or disclose
            your information as evidence in litigation in which we are involved.
          </li>
          <li data-custom-class="body_text">
            <strong>Vital Interests.</strong> We may process your information where we believe it is
            necessary to protect your vital interests or the vital interests of a third party, such as
            situations involving potential threats to the safety of any person.
          </li>
        </ul>
        <p data-custom-class="body_text">
          <strong>
            <u>
              <em>If you are located in Canada, this section applies to you.</em>
            </u>
          </strong>
        </p>
        <p data-custom-class="body_text">
          We may process your information if you have given us specific permission (i.e. express
          consent) to use your personal information for a specific purpose, or in situations where
          your permission can be inferred (i.e. implied consent). You can{" "}
          <a data-custom-class="link" href="#withdrawconsent">
            withdraw your consent
          </a>{" "}
          at any time. In some exceptional cases, we may be legally permitted under applicable law to
          process your information without your consent, including for investigations and fraud
          detection and prevention, business transactions provided certain conditions are met, and
          other circumstances permitted by Canadian law.
        </p>

        <h2 id="whoshare" data-custom-class="heading_1">
          4. WHEN AND WITH WHOM DO WE SHARE YOUR PERSONAL INFORMATION?
        </h2>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>
            We may share information in specific situations described in this section and/or with the
            following third parties.
          </em>
        </p>
        <p data-custom-class="body_text">
          We may need to share your personal information in the following situations:
        </p>
        <ul>
          <li data-custom-class="body_text">
            <strong>Business Transfers.</strong> We may share or transfer your information in
            connection with, or during negotiations of, any merger, sale of company assets,
            financing, or acquisition of all or a portion of our business to another company.
          </li>
        </ul>

        <h2 id="cookies" data-custom-class="heading_1">
          5. DO WE USE COOKIES AND OTHER TRACKING TECHNOLOGIES?
        </h2>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>We may use cookies and other tracking technologies to collect and store your information.</em>
        </p>
        <p data-custom-class="body_text">
          We may use cookies and similar tracking technologies (like web beacons and pixels) to
          gather information when you interact with our Services. Some online tracking technologies
          help us maintain the security of our Services and your account, prevent crashes, fix bugs,
          save your preferences, and assist with basic site functions.
        </p>
        <p data-custom-class="body_text">
          We also permit third parties and service providers to use online tracking technologies on
          our Services for analytics and advertising, including to help manage and display
          advertisements or to tailor advertisements to your interests.
        </p>
        <p data-custom-class="body_text">
          To the extent these online tracking technologies are deemed to be a &apos;sale&apos;/&apos;sharing&apos;
          (which includes targeted advertising, as defined under the applicable laws) under applicable
          US state laws, you can opt out of these online tracking technologies by submitting a request
          as described below under{" "}
          <a data-custom-class="link" href="#uslaws">
            DO UNITED STATES RESIDENTS HAVE SPECIFIC PRIVACY RIGHTS?
          </a>
        </p>

        <h2 id="ai" data-custom-class="heading_1">
          6. DO WE OFFER ARTIFICIAL INTELLIGENCE-BASED PRODUCTS?
        </h2>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>
            We offer products, features, or tools powered by artificial intelligence, machine
            learning, or similar technologies.
          </em>
        </p>
        <p data-custom-class="body_text">
          As part of our Services, we offer products, features, or tools powered by artificial
          intelligence, machine learning, or similar technologies (collectively, &apos;AI
          Products&apos;). These tools are designed to enhance your experience and provide you with
          innovative solutions. The terms in this Privacy Notice govern your use of the AI Products
          within our Services.
        </p>
        <p data-custom-class="body_text">
          <strong>Use of AI Technologies</strong>
        </p>
        <p data-custom-class="body_text">
          We provide the AI Products through third-party service providers (&apos;AI Service
          Providers&apos;), including OpenAI. As outlined in this Privacy Notice, your input, output,
          and personal information will be shared with and processed by these AI Service Providers to
          enable your use of our AI Products for purposes outlined in{" "}
          <a data-custom-class="link" href="#legalbases">
            WHAT LEGAL BASES DO WE RELY ON TO PROCESS YOUR PERSONAL INFORMATION?
          </a>{" "}
          You must not use the AI Products in any way that violates the terms or policies of any AI
          Service Provider.
        </p>
        <p data-custom-class="body_text">
          <strong>Our AI Products</strong> are designed for the following functions:
        </p>
        <ul>
          <li data-custom-class="body_text">AI applications</li>
          <li data-custom-class="body_text">AI document generation</li>
          <li data-custom-class="body_text">AI insights</li>
        </ul>
        <p data-custom-class="body_text">
          <strong>How We Process Your Data Using AI</strong>
        </p>
        <p data-custom-class="body_text">
          All personal information processed using our AI Products is handled in line with our
          Privacy Notice and our agreement with third parties. This ensures high security and
          safeguards your personal information throughout the process.
        </p>

        <h2 id="sociallogins" data-custom-class="heading_1">
          7. HOW DO WE HANDLE YOUR SOCIAL LOGINS?
        </h2>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>
            If you choose to register or log in to our Services using a social media account, we may
            have access to certain information about you.
          </em>
        </p>
        <p data-custom-class="body_text">
          Our Services offer you the ability to register and log in using your third-party social
          media account details. Where you choose to do this, we will receive certain profile
          information about you from your social media provider. The profile information we receive
          may vary depending on the social media provider concerned, but will often include your
          name, email address, friends list, and profile picture, as well as other information you
          choose to make public on such a social media platform.
        </p>
        <p data-custom-class="body_text">
          We will use the information we receive only for the purposes that are described in this
          Privacy Notice or that are otherwise made clear to you on the relevant Services. Please
          note that we do not control, and are not responsible for, other uses of your personal
          information by your third-party social media provider.
        </p>

        <h2 id="inforetain" data-custom-class="heading_1">
          8. HOW LONG DO WE KEEP YOUR INFORMATION?
        </h2>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>
            We keep your information for as long as necessary to fulfil the purposes outlined in this
            Privacy Notice unless otherwise required by law.
          </em>
        </p>
        <p data-custom-class="body_text">
          We will only keep your personal information for as long as it is necessary for the purposes
          set out in this Privacy Notice, unless a longer retention period is required or permitted
          by law (such as tax, accounting, or other legal requirements). No purpose in this notice
          will require us keeping your personal information for longer than the period of time in
          which users have an account with us.
        </p>
        <p data-custom-class="body_text">
          When we have no ongoing legitimate business need to process your personal information, we
          will either delete or anonymise such information, or, if this is not possible (for example,
          because your personal information has been stored in backup archives), then we will
          securely store your personal information and isolate it from any further processing until
          deletion is possible.
        </p>

        <h2 id="infosafe" data-custom-class="heading_1">
          9. HOW DO WE KEEP YOUR INFORMATION SAFE?
        </h2>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>
            We aim to protect your personal information through a system of organisational and
            technical security measures.
          </em>
        </p>
        <p data-custom-class="body_text">
          We have implemented appropriate and reasonable technical and organisational security
          measures designed to protect the security of any personal information we process. However,
          despite our safeguards and efforts to secure your information, no electronic transmission
          over the Internet or information storage technology can be guaranteed to be 100% secure, so
          we cannot promise or guarantee that hackers, cybercriminals, or other unauthorised third
          parties will not be able to defeat our security and improperly collect, access, steal, or
          modify your information. Although we will do our best to protect your personal information,
          transmission of personal information to and from our Services is at your own risk. You
          should only access the Services within a secure environment.
        </p>

        <h2 id="infominors" data-custom-class="heading_1">
          10. DO WE COLLECT INFORMATION FROM MINORS?
        </h2>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>
            We do not knowingly collect data from or market to children under 18 years of age or the
            equivalent age as specified by law in your jurisdiction.
          </em>
        </p>
        <p data-custom-class="body_text">
          We do not knowingly collect, solicit data from, or market to children under 18 years of age
          or the equivalent age as specified by law in your jurisdiction, nor do we knowingly sell
          such personal information. By using the Services, you represent that you are at least 18 or
          the equivalent age as specified by law in your jurisdiction or that you are the parent or
          guardian of such a minor and consent to such minor dependent&apos;s use of the Services. If
          we learn that personal information from users less than 18 years of age or the equivalent
          age as specified by law in your jurisdiction has been collected, we will deactivate the
          account and take reasonable measures to promptly delete such data from our records. If you
          become aware of any data we may have collected from children under age 18 or the equivalent
          age as specified by law in your jurisdiction, please contact us at{" "}
          <a data-custom-class="link" href="mailto:mridulbhagat120@gmail.com">
            mridulbhagat120@gmail.com
          </a>
          .
        </p>

        <h2 id="privacyrights" data-custom-class="heading_1">
          11. WHAT ARE YOUR PRIVACY RIGHTS?
        </h2>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>
            Depending on your state of residence in the US or in some regions, such as the European
            Economic Area (EEA), United Kingdom (UK), Switzerland, and Canada, you have rights that
            allow you greater access to and control over your personal information. You may review,
            change, or terminate your account at any time, depending on your country, province, or
            state of residence.
          </em>
        </p>
        <p data-custom-class="body_text">
          In some regions (like the EEA, UK, Switzerland, and Canada), you have certain rights under
          applicable data protection laws. These may include the right (i) to request access and
          obtain a copy of your personal information, (ii) to request rectification or erasure; (iii)
          to restrict the processing of your personal information; (iv) if applicable, to data
          portability; and (v) not to be subject to automated decision-making. In certain
          circumstances, you may also have the right to object to the processing of your personal
          information. You can make such a request by contacting us by using the contact details
          provided in{" "}
          <a data-custom-class="link" href="#contact">
            HOW CAN YOU CONTACT US ABOUT THIS NOTICE?
          </a>
        </p>
        <p data-custom-class="body_text">
          We will consider and act upon any request in accordance with applicable data protection
          laws.
        </p>
        <p data-custom-class="body_text">
          If you are located in the UK and are unhappy with how we have handled your personal
          information, you can make a complaint directly to us. How to contact us:
        </p>
        <ul>
          <li data-custom-class="body_text">
            <strong>Online:</strong>{" "}
            <a data-custom-class="link" href="https://goprism.io/connect" target="_blank" rel="noopener noreferrer">
              https://goprism.io/connect
            </a>
          </li>
          <li data-custom-class="body_text">
            <strong>Email:</strong>{" "}
            <a data-custom-class="link" href="mailto:hello@goprism.io">
              hello@goprism.io
            </a>
          </li>
        </ul>
        <p id="withdrawconsent" data-custom-class="body_text">
          <strong>
            <u>Withdrawing your consent:</u>
          </strong>{" "}
          If we are relying on your consent to process your personal information, which may be
          express and/or implied consent depending on the applicable law, you have the right to
          withdraw your consent at any time by contacting us using the contact details provided in{" "}
          <a data-custom-class="link" href="#contact">
            HOW CAN YOU CONTACT US ABOUT THIS NOTICE?
          </a>
        </p>
        <h3 data-custom-class="heading_2">Account Information</h3>
        <p data-custom-class="body_text">
          If you would at any time like to review or change the information in your account or
          terminate your account, you can log in to your account settings and update your user
          account. Upon your request to terminate your account, we will deactivate or delete your
          account and information from our active databases. However, we may retain some information
          in our files to prevent fraud, troubleshoot problems, assist with any investigations,
          enforce our legal terms and/or comply with applicable legal requirements.
        </p>
        <p data-custom-class="body_text">
          If you have questions or comments about your privacy rights, you may email us at{" "}
          <a data-custom-class="link" href="mailto:hello@goprism.io">
            hello@goprism.io
          </a>
          .
        </p>

        <h2 id="DNT" data-custom-class="heading_1">
          12. CONTROLS FOR DO-NOT-TRACK FEATURES
        </h2>
        <p data-custom-class="body_text">
          Most web browsers and some mobile operating systems and mobile applications include a
          Do-Not-Track (&apos;DNT&apos;) feature or setting you can activate to signal your privacy
          preference not to have data about your online browsing activities monitored and collected.
          At this stage, no uniform technology standard for recognising and implementing DNT signals
          has been finalised. As such, we do not currently respond to DNT browser signals or any
          other mechanism that automatically communicates your choice not to be tracked online. If a
          standard for online tracking is adopted that we must follow in the future, we will inform
          you about that practice in a revised version of this Privacy Notice.
        </p>
        <p data-custom-class="body_text">
          California law requires us to let you know how we respond to web browser DNT signals.
          Because there currently is not an industry or legal standard for recognising or honouring
          DNT signals, we do not respond to them at this time.
        </p>

        <h2 id="uslaws" data-custom-class="heading_1">
          13. DO UNITED STATES RESIDENTS HAVE SPECIFIC PRIVACY RIGHTS?
        </h2>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>
            If you are a resident of California, Colorado, Connecticut, Delaware, Florida, Indiana,
            Iowa, Kentucky, Maryland, Minnesota, Montana, Nebraska, New Hampshire, New Jersey,
            Oregon, Rhode Island, Tennessee, Texas, Utah, or Virginia, you may have the right to
            request access to and receive details about the personal information we maintain about
            you and how we have processed it, correct inaccuracies, get a copy of, or delete your
            personal information. You may also have the right to withdraw your consent to our
            processing of your personal information. These rights may be limited in some
            circumstances by applicable law.
          </em>
        </p>
        <h3 data-custom-class="heading_2">Your Rights</h3>
        <p data-custom-class="body_text">
          You have rights under certain US state data protection laws. However, these rights are not
          absolute, and in certain cases, we may decline your request as permitted by law. These
          rights include:
        </p>
        <ul>
          <li data-custom-class="body_text">
            <strong>Right to know</strong> whether or not we are processing your personal data
          </li>
          <li data-custom-class="body_text">
            <strong>Right to access</strong> your personal data
          </li>
          <li data-custom-class="body_text">
            <strong>Right to correct</strong> inaccuracies in your personal data
          </li>
          <li data-custom-class="body_text">
            <strong>Right to request</strong> the deletion of your personal data
          </li>
          <li data-custom-class="body_text">
            <strong>Right to obtain a copy</strong> of the personal data you previously shared with us
          </li>
          <li data-custom-class="body_text">
            <strong>Right to non-discrimination</strong> for exercising your rights
          </li>
          <li data-custom-class="body_text">
            <strong>Right to opt out</strong> of the processing of your personal data if it is used
            for targeted advertising (or sharing as defined under California&apos;s privacy law), the
            sale of personal data, or profiling in furtherance of decisions that produce legal or
            similarly significant effects
          </li>
        </ul>
        <h3 data-custom-class="heading_2">How to Exercise Your Rights</h3>
        <p data-custom-class="body_text">
          To exercise these rights, you can contact us by submitting a{" "}
          <a
            data-custom-class="link"
            href="https://app.termly.io/dsar/c5aa43ec-bc1f-4b13-91ff-8d15f822b1f3"
            rel="noopener noreferrer"
            target="_blank"
          >
            data subject access request
          </a>
          , by emailing us at{" "}
          <a data-custom-class="link" href="mailto:hello@goprism.io">
            hello@goprism.io
          </a>
          , by visiting{" "}
          <a data-custom-class="link" href="https://goprism.io/connect" target="_blank" rel="noopener noreferrer">
            https://goprism.io/connect
          </a>
          , or by referring to the contact details at the bottom of this document.
        </p>
        <h3 data-custom-class="heading_2">California &apos;Shine The Light&apos; Law</h3>
        <p data-custom-class="body_text">
          California Civil Code Section 1798.83, also known as the &apos;Shine The Light&apos; law,
          permits our users who are California residents to request and obtain from us, once a year
          and free of charge, information about categories of personal information (if any) we
          disclosed to third parties for direct marketing purposes and the names and addresses of all
          third parties with which we shared personal information in the immediately preceding
          calendar year. If you are a California resident and would like to make such a request,
          please submit your request in writing to us by using the contact details provided in{" "}
          <a data-custom-class="link" href="#contact">
            HOW CAN YOU CONTACT US ABOUT THIS NOTICE?
          </a>
        </p>

        <h2 id="clausea" data-custom-class="heading_1">
          14. AI PROCESSING
        </h2>
        <p data-custom-class="body_text">
          AI Processing: Prism uses artificial intelligence to process content that users voluntarily
          import into the Service. This processing is performed solely to provide requested features
          such as organizing conversations into notes, generating clusters, extracting key
          information, summarization, and semantic search. Users are responsible for ensuring they
          have the necessary rights to upload and process the content they submit.
        </p>

        <h2 id="policyupdates" data-custom-class="heading_1">
          15. DO WE MAKE UPDATES TO THIS NOTICE?
        </h2>
        <p data-custom-class="body_text">
          <strong>
            <em>In Short:</em>
          </strong>{" "}
          <em>Yes, we will update this notice as necessary to stay compliant with relevant laws.</em>
        </p>
        <p data-custom-class="body_text">
          We may update this Privacy Notice from time to time. The updated version will be indicated
          by an updated &apos;Revised&apos; date at the top of this Privacy Notice. If we make
          material changes to this Privacy Notice, we may notify you either by prominently posting a
          notice of such changes or by directly sending you a notification. We encourage you to
          review this Privacy Notice frequently to be informed of how we are protecting your
          information.
        </p>

        <h2 id="contact" data-custom-class="heading_1">
          16. HOW CAN YOU CONTACT US ABOUT THIS NOTICE?
        </h2>
        <p data-custom-class="body_text">
          If you have questions or comments about this notice, you may email us at{" "}
          <a data-custom-class="link" href="mailto:mridulbhagat120@gmail.com">
            mridulbhagat120@gmail.com
          </a>{" "}
          or contact us by post at:
        </p>
        <p data-custom-class="body_text">
          Prism
          <br />
          CB-1/3, Santiban Abasan, FL-3A, BL-C, Railpukur road
          <br />
          Baguiati, Kolkata - 700059
          <br />
          Kolkata, West Bengal 700059
          <br />
          India
        </p>

        <h2 id="request" data-custom-class="heading_1">
          17. HOW CAN YOU REVIEW, UPDATE, OR DELETE THE DATA WE COLLECT FROM YOU?
        </h2>
        <p data-custom-class="body_text">
          Based on the applicable laws of your country or state of residence in the US, you may have
          the right to request access to the personal information we collect from you, details about
          how we have processed it, correct inaccuracies, or delete your personal information. You
          may also have the right to withdraw your consent to our processing of your personal
          information. These rights may be limited in some circumstances by applicable law. To
          request to review, update, or delete your personal information, please fill out and submit
          a{" "}
          <a
            data-custom-class="link"
            href="https://app.termly.io/dsar/c5aa43ec-bc1f-4b13-91ff-8d15f822b1f3"
            rel="noopener noreferrer"
            target="_blank"
          >
            data subject access request
          </a>
          .
        </p>

        <p className="privacy-policy-termly-credit" data-custom-class="body_text">
          This Privacy Policy was created using Termly&apos;s{" "}
          <a
            data-custom-class="link"
            href="https://termly.io/products/privacy-policy-generator/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Privacy Policy Generator
          </a>
          .
        </p>
      </main>
    </div>
  )
}
